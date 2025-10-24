import { createWriteStream } from 'node:fs';
import { mkdir, rm } from 'node:fs/promises';
import { resolve as resolvePath } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { ReadableStream as WebReadableStream } from 'node:stream/web';
import { client } from '@hive/api';
import { parseApiBinaryResponse, parseApiResponse } from '@hive/api/response';
import type { Connection } from '@hive/sdk/connection';
import { Database, type DatabaseMetadata } from '@hive/sdk/database';
import type { Driver } from '@hive/sdk/driver';
import {
  InvalidCredentialsError,
  MissingCredentialsError,
  NetworkError,
  ResourceNotFoundError,
  serializeError,
} from '@hive/sdk/errors';
import {
  type EventEmitter,
  type EventMap,
  ResourceGetContentsEvent,
  ResourceGetMetadataEvent,
  ResourceSetContentsEvent,
  ResourceTransactionEvent,
  type SerializedResourceTransactionEvent,
  StorageCreateEvent,
  StorageDeleteEvent,
  StorageFreeEvent,
  StorageGetEvent,
  StorageHasEvent,
  StorageListEvent,
  StorageStartEvent,
  StorageStopEvent,
  UnexpectedErrorEvent,
} from '@hive/sdk/events';
import { formatDuration } from '@hive/sdk/format';
import type { Logger } from '@hive/sdk/logger';
import { Namespace, type NamespaceMetadata } from '@hive/sdk/namespace';
import { Operation, type Trace } from '@hive/sdk/operation';
import type { Protocol } from '@hive/sdk/protocol';
import {
  deserializeMetadata,
  type InstanceFor,
  type MetadataFor,
  Selector,
  type SerializedMetadataFor,
} from '@hive/sdk/selector';
import { SQLITE_FIXTURE } from '@hive/sdk/sqlite';
import {
  type CreateResourceOptions,
  Storage,
  type StorageStartOptions,
} from '@hive/sdk/storage';
import {
  isWrite,
  type RowObject,
  type RowValues,
  type Transaction,
  type TransactionResult,
} from '@hive/sdk/transaction';
import { ByteStream, byteStreamToBinary, uint8ArrayToArrayBuffer } from '@hive/streams';
import { WebSocketClient } from '@juriadams/sockets';

interface PendingEntry<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (err: Error) => void;
}

export type ReplicationStorageConfig = {
  /**
   * Address to reach the API of the remote `Server` instance at.
   *
   * The `ReplicationStorage` will automatically append the API version to the
   * configured address.
   *
   * @example
   * ```ts
   * new ReplicationStorage({
   *   remote: 'http://localhost:3000/api',
   *   //   => 'http://localhost:3000/api/v1'
   * });
   * ```
   *
   * @example
   * ```ts
   * new ReplicationStorage({
   *   remote: 'https://api.acme.co',
   *   //   => 'https://api.acme.co/v1'
   * });
   * ```
   */
  remote: string;

  /**
   * Token to use for authentication.
   *
   * @default null
   */
  token?: string | null | undefined;

  /**
   * Path to the directory in which to persist state.
   *
   * Either an absolute path or a path relative to the current
   * working directory.
   */
  dir: string;
};

export class ReplicationStorage extends Storage {
  public static readonly name = 'replication-storage';

  private readonly remote: string;

  private readonly token: string | null = null;

  private readonly dir: string;

  public wsc: WebSocketClient<Protocol>;

  private driver: Driver | null = null;

  private events: EventEmitter<EventMap> | null = null;

  private logger: Logger | null = null;

  private onError: ((event: UnexpectedErrorEvent) => void) | null = null;

  private readonly pending: {
    start: PendingEntry<ReplicationStorage> | null;

    stop: PendingEntry<ReplicationStorage> | null;

    create: Map<
      string,
      PendingEntry<{
        resource: InstanceFor<Selector>;
        metadata: MetadataFor<Selector>;
      }>
    >;

    get: Map<
      string,
      PendingEntry<{
        resource: InstanceFor<Selector>;
        metadata: MetadataFor<Selector>;
      }>
    >;

    getMetadata: Map<string, PendingEntry<MetadataFor<Selector>>>;

    getContents: Map<
      string,
      PendingEntry<{
        contents: ByteStream;
        metadata: DatabaseMetadata;
      }>
    >;

    setContents: Map<string, PendingEntry<void>>;

    query: Map<
      string,
      Map<string, PendingEntry<TransactionResult<ReadonlyArray<RowObject | RowValues>>>>
    >;

    free: Map<string, PendingEntry<void>>;

    delete: Map<string, PendingEntry<void>>;
  } = {
    start: null,
    stop: null,
    create: new Map(),
    get: new Map(),
    getMetadata: new Map(),
    getContents: new Map(),
    setContents: new Map(),
    query: new Map(),
    free: new Map(),
    delete: new Map(),
  };

  /**
   * Buffer of inflight transactions received while a Resource is being
   * replicated. A key exists in this Map only while buffering inflight
   * transactions for that Resource; after draining, the entry is removed.
   */
  public inflight = new Map<string, Array<SerializedResourceTransactionEvent>>();

  /**
   * ApiClient instance to use for interacting with the remote `Hive`
   * instance through its REST API.
   */
  private readonly api: ReturnType<typeof client>;

  /**
   * Promise tracking the cleanup operation when connection closes.
   */
  private cleanup: Promise<void> | null = null;

  /**
   * Map containing references and metadata of all open Resources.
   */
  private readonly open = new Map<
    string,
    {
      connection: Connection | null;
      resource: Database | Namespace;
      metadata: DatabaseMetadata | NamespaceMetadata;
    }
  >();

  constructor(config: ReplicationStorageConfig) {
    super();

    this.remote = config.remote;
    this.token = config.token ?? null;
    this.dir = resolvePath(config.dir);

    this.api = client(this.remote);
    this.wsc = new WebSocketClient<Protocol>({
      url: `${this.remote}/v1/stream`,
      onError: ({ error }) => this.onError?.(new UnexpectedErrorEvent({ error })),
    });
  }

  /**
   * Start the ReplicationStorage instance.
   *
   * Flow:
   * - Validates required dependencies (Driver, EventEmitter)
   * - Establishes WebSocket connection to remote
   * - Sets up disconnect handler for cleanup
   * - Sets up message handler for events
   * - Emits `StorageStartEvent`
   *
   * @param opts Configuration options
   *
   * @returns Promise resolving the `ReplicationStorage` instance once started.
   */
  public async start(
    opts: Omit<StorageStartOptions, 'driver' | 'logger' | 'onError'> & {
      driver?: StorageStartOptions['driver'] | null | undefined;
      logger?: StorageStartOptions['logger'] | null | undefined;
      onError?: StorageStartOptions['onError'] | null | undefined;
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<this> {
    if (this.pending.start) return this.pending.start.promise as Promise<this>;

    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: StorageStartEvent.type,
      trace,
    });

    if (!opts.driver)
      throw new Error(
        'A Driver instance is required by the ReplicationStorage. Please provide it when initializing the Hive instance.',
      );

    if (!opts.events)
      throw new Error(
        'An EventEmitter instance is required by the ReplicationStorage. Please provide it when initializing the Hive instance.',
      );

    this.driver = opts.driver ?? null;
    this.events = opts.events;
    this.logger = opts.logger ?? null;
    this.onError = opts.onError ?? null;

    let resolve!: (value: this) => void;
    let reject!: (err: Error) => void;

    // biome-ignore lint/suspicious/noAsyncPromiseExecutor: Required.
    const promise = new Promise<this>(async (res, rej) => {
      resolve = res;
      reject = rej;

      try {
        // Create the directory to use for storing replicated state.
        await mkdir(this.dir, { recursive: true });

        // Establish a connection to the remote instance.
        await this.wsc
          .connect({
            timeout: 5_000,
            data: {
              token: this.token,
            },
          })
          .catch((err) => {
            if (err.name === MissingCredentialsError.name)
              throw new MissingCredentialsError();

            if (err.name === InvalidCredentialsError.name)
              throw new InvalidCredentialsError();

            throw err;
          });

        this.wsc.on('disconnect', async () => {
          // If cleanup is already in progress, return the existing promise.
          if (this.cleanup) return this.cleanup;

          const trace = crypto.randomUUID();
          const operation = new Operation({ trace });

          this.logger?.warn('connection closed, cleaning up', {
            module: ReplicationStorage.name,
            trace,
            dur: formatDuration(operation.duration),
            remote: this.remote,
          });

          const err = new NetworkError('Connection to the remote has been closed.');

          // Reject all pending queries.
          for (const [resourceKey, queries] of this.pending.query) {
            for (const [trace, pending] of queries) {
              pending.reject(err);
              queries.delete(trace);
            }

            this.pending.query.delete(resourceKey);
          }

          // Reject all pending setContents operations.
          for (const [key, pending] of this.pending.setContents) {
            pending.reject(err);
            this.pending.setContents.delete(key);
          }

          // Reject all pending deletes.
          for (const [key, pending] of this.pending.delete) {
            pending.reject(err);
            this.pending.delete.delete(key);
          }

          // Reject all pending get operations.
          for (const [key, pending] of this.pending.get) {
            pending.reject(err);
            this.pending.get.delete(key);
          }

          // Reject all pending create operations.
          for (const [key, pending] of this.pending.create) {
            pending.reject(err);
            this.pending.create.delete(key);
          }

          // Reject all pending getContents operations.
          for (const [key, pending] of this.pending.getContents) {
            pending.reject(err);
            this.pending.getContents.delete(key);
          }

          // Reject all pending getMetadata operations.
          for (const [key, pending] of this.pending.getMetadata) {
            pending.reject(err);
            this.pending.getMetadata.delete(key);
          }

          // Reject all pending free operations.
          for (const [key, pending] of this.pending.free) {
            pending.reject(err);
            this.pending.free.delete(key);
          }

          // Clear all transaction buffers.
          this.inflight.clear();

          // Track the cleanup operation to prevent races.
          this.cleanup = (async () => {
            // Clean up all open resources.
            for (const [key, { connection, resource }] of this.open) {
              // If a connection is open, close it.
              if (connection)
                await connection.close({ trace }).catch(() => {
                  // Ignore close errors.
                });

              // Remove the Resource from the open map.
              this.open.delete(key);

              // Delete the directory recursively.
              if (resource.type !== 'namespace') {
                const dir = resolvePath(this.dir, resource.path);

                await rm(dir, { recursive: true, force: true }).catch(() => {
                  // Ignore deletion errors.
                });
              }
            }
          })()
            .then(() => undefined)
            .finally(() => {
              this.cleanup = null;
            });

          return this.cleanup;
        });

        this.wsc.on('message', async ({ channel, key, data }) => {
          try {
            switch (key) {
              /**
               * Handle transaction broadcasts from remote.
               *
               * Flow (Resource being replicated):
               * - Adds transaction to inflight buffer
               * - Will be applied in `get` after replication completes
               *
               * Flow (Resource open):
               * - Applies transaction to replicated Database
               * - Updates modifiedAt timestamp
               * - Resolves pending Transaction if awaiting response
               * - Emits `ResourceTransactionEvent`
               *
               * Flow (Resource not open):
               * - Emits `ResourceTransactionEvent` (for downstream replicas)
               */
              case ResourceTransactionEvent.type: {
                const selector = new Selector(data.resource);

                const event = new ResourceTransactionEvent({
                  id: data.id,
                  trace: data.trace,
                  resource: selector,
                  transaction: data.transaction,
                });

                const operation = new Operation({
                  type: ResourceTransactionEvent.type,
                  trace: data.trace,
                });

                // If the Resource is currently being replicated, add the
                // received Transaction to the buffer.
                const buffer = this.inflight.get(selector.key);
                if (buffer) {
                  buffer.push(data);
                  return;
                }

                // If the Resource is not open, just broadcast the event.
                const open = this.open.get(selector.key);
                if (!open || !open.connection) {
                  this.events?.emit(event.type, event);
                  return;
                }

                // Apply the Transaction to the locally replicated Resource.
                const res = await open.connection.query(event.transaction, {
                  trace: data.trace,
                });

                // Update the `modifiedAt` timestamp of the Resource.
                open.metadata.modifiedAt = new Date();

                // Resolve the pending query if it exists.
                const pending = this.pending.query.get(selector.key)?.get(data.trace);
                if (pending) {
                  pending.resolve(res);
                  this.pending.query.get(selector.key)?.delete(data.trace);

                  // If no more pending queries for this resource, remove
                  // the resource map.
                  if (this.pending.query.get(selector.key)?.size === 0) {
                    this.pending.query.delete(selector.key);
                  }
                }

                this.logger?.info('applied transaction received from remote', {
                  module: ReplicationStorage.name,
                  resource: selector.key,
                  trace: data.trace,
                  dur: formatDuration(operation.duration),
                });

                // Broadcast the received event.
                this.events?.emit(event.type, event);

                break;
              }

              /**
               * Handle setContents broadcasts from remote.
               *
               * Flow (Resource not open, no pending):
               * - Just broadcasts event to downstream replicas
               *
               * Flow (Resource being replicated):
               * - Clears inflight buffer (abort replication)
               * - Proceeds to cleanup if Resource is open
               *
               * Flow (Resource open with pending setContents):
               * - Incoming message confirms contents were accepted and replaced
               * - Closes existing connection
               * - Removes from open map
               * - Deletes directory
               * - Re-replicates with fresh contents via `get`
               * - Resolves pending promise
               *
               * Flow (Resource open without pending):
               * - Same cleanup and re-replication
               * - Emits `ResourceSetContentsEvent` (initiated by another replica)
               *
               * Event emission:
               * - With pending: `ResourceSetContentsEvent` is emitted by
               *   `setContents` after the operation was confirmed.
               * - Without pending: Emits `ResourceSetContentsEvent`.
               */
              case ResourceSetContentsEvent.type: {
                const selector = new Selector(data.resource);

                const event = new ResourceSetContentsEvent({
                  id: data.id,
                  trace: data.trace,
                  resource: selector,
                });

                // Clear transaction buffer if resource was being replicated.
                const buffer = this.inflight.get(selector.key);
                if (buffer) this.inflight.delete(selector.key);

                // Get open resource and pending setContents operation.
                const open = this.open.get(selector.key);
                const pending = this.pending.setContents.get(selector.key);

                // If the Resource is not open and there is no pending operation,
                // only forward the event.
                if (!open && !pending) {
                  this.events?.emit(event.type, event);
                  return;
                }

                // If the Resource is open, clean it up. Replication is
                // triggered by subsequent operations.
                if (open) {
                  try {
                    // Close the connection if one is open.
                    if (open.connection)
                      await open.connection.close({ trace: data.trace }).catch(() => {
                        // Ignore close errors.
                      });

                    // Remove from open map.
                    this.open.delete(selector.key);

                    // Delete the directory recursively.
                    if (selector.type !== 'namespace') {
                      const dir = resolvePath(this.dir, selector.path);
                      await rm(dir, { recursive: true, force: true }).catch(() => {
                        // Ignore deletion errors.
                      });
                    }

                    // Clear inflight buffer.
                    this.inflight.delete(selector.key);

                    this.logger?.info(
                      'resource contents replaced remotely, invalidated local copy',
                      {
                        module: ReplicationStorage.name,
                        resource: selector.key,
                        trace: data.trace,
                      },
                    );
                  } catch (err) {
                    // Reject the pending operation if it exists.
                    if (pending) {
                      const error = err instanceof Error ? err : new Error(String(err));
                      pending.reject(error);
                      this.pending.setContents.delete(selector.key);
                    }

                    // Don't proceed.
                    return;
                  }
                }

                // If there was a pending setContents operation, resolve it now.
                if (pending) {
                  this.logger?.info('updated resource contents', {
                    module: ReplicationStorage.name,
                    resource: selector.key,
                    trace: data.trace,
                  });

                  // Emit event (setContents method didn't emit because resource was open).
                  this.events?.emit(event.type, event);

                  // Resolve the pending promise.
                  pending.resolve();

                  // Cleanup pending entry.
                  this.pending.setContents.delete(selector.key);
                } else {
                  // Only forward the event if initiated by a different instance.
                  this.events?.emit(event.type, event);
                }

                break;
              }

              /**
               * Handle delete broadcasts from remote.
               *
               * Flow (Resource not open, no pending):
               * - Broadcasts `StorageDeleteEvent` to downstream replicas
               *
               * Flow (Resource being replicated):
               * - Clears inflight buffer (aborts replication)
               * - Proceeds to cleanup if Resource is open
               *
               * Flow (Resource open):
               * - Closes existing connection
               * - Removes from open map
               * - Rejects all pending operations for the Resource
               * - Deletes directory
               * - Clears inflight buffer
               * - Leaves channel
               * - Resolves pending delete if exists
               * - Emits `StorageDeleteEvent`
               *
               * Event emission:
               * - Always emits `StorageDeleteEvent`
               *
               * Pending operations rejected:
               * - `query`, `get`, `create`, `getContents`, `setContents`,
               *   `getMetadata` and `free`
               */
              case StorageDeleteEvent.type: {
                const selector = new Selector(data.resource);

                const event = new StorageDeleteEvent({
                  id: data.id,
                  trace: data.trace,
                  resource: selector,
                });

                // Get open resource and pending delete operation.
                const open = this.open.get(selector.key);
                const pending = this.pending.delete.get(selector.key);

                // If resource is not open and no pending operation, just broadcast.
                if (!open && !pending) {
                  this.events?.emit(event.type, event);
                  return;
                }

                // If resource is open, cleanup.
                if (open) {
                  try {
                    // Close the connection if it exists.
                    if (open.connection)
                      await open.connection.close({ trace: data.trace }).catch(() => {
                        // Ignore close errors.
                      });

                    // Remove from open map.
                    this.open.delete(selector.key);

                    // Reject any pending operations before deleting
                    // replicated state.
                    const err = new ResourceNotFoundError(selector);

                    const queries = this.pending.query.get(selector.key);
                    if (queries) {
                      for (const [trace, pending] of queries) {
                        pending.reject(err);
                        queries.delete(trace);
                      }
                      this.pending.query.delete(selector.key);
                    }

                    const getOp = this.pending.get.get(selector.key);
                    if (getOp) {
                      getOp.reject(err);
                      this.pending.get.delete(selector.key);
                    }

                    const createOp = this.pending.create.get(selector.key);
                    if (createOp) {
                      createOp.reject(err);
                      this.pending.create.delete(selector.key);
                    }

                    const getContentsOp = this.pending.getContents.get(selector.key);
                    if (getContentsOp) {
                      getContentsOp.reject(err);
                      this.pending.getContents.delete(selector.key);
                    }

                    const setContentsOp = this.pending.setContents.get(selector.key);
                    if (setContentsOp) {
                      setContentsOp.reject(err);
                      this.pending.setContents.delete(selector.key);
                    }

                    const getMetadataOp = this.pending.getMetadata.get(selector.key);
                    if (getMetadataOp) {
                      getMetadataOp.reject(err);
                      this.pending.getMetadata.delete(selector.key);
                    }

                    const freeOp = this.pending.free.get(selector.key);
                    if (freeOp) {
                      freeOp.reject(err);
                      this.pending.free.delete(selector.key);
                    }

                    // Delete the directory recursively.
                    if (selector.type !== 'namespace') {
                      const dir = resolvePath(this.dir, selector.path);
                      await rm(dir, { recursive: true, force: true }).catch(() => {
                        // Ignore deletion errors.
                      });
                    }

                    // Clear inflight buffer.
                    this.inflight.delete(selector.key);

                    // Leave the channel.
                    if (this.wsc.channels.has(selector.key)) {
                      await this.wsc
                        .leave(selector.key, {
                          timeout: 5_000,
                        })
                        .catch(() => {
                          // Ignore unsubscribe errors.
                        });
                    }

                    this.logger?.info(
                      'resource deleted remotely, purged locally replicated state',
                      {
                        module: ReplicationStorage.name,
                        resource: selector.key,
                        trace: data.trace,
                      },
                    );
                  } catch (err) {
                    // Reject pending delete if it exists.
                    if (pending) {
                      const error = err instanceof Error ? err : new Error(String(err));
                      pending.reject(error);
                      this.pending.delete.delete(selector.key);
                    }

                    // Don't proceed.
                    return;
                  }
                }

                // Always broadcast the event.
                this.events?.emit(event.type, event);

                // If there was a pending delete operation, resolve it.
                if (pending) {
                  pending.resolve();
                  this.pending.delete.delete(selector.key);
                }

                break;
              }

              default:
                this.logger?.warn('received unexpected message on channel', {
                  module: ReplicationStorage.name,
                  trace,
                  channel: channel,
                  payload: JSON.stringify(data),
                });
            }
          } catch (err) {
            const error = err instanceof Error ? err : new Error(String(err));

            if (this.onError) {
              this.onError(new UnexpectedErrorEvent({ error }));
            } else {
              console.error('Unhandled error in message handler:', error);
            }
          }
        });

        this.logger?.info('initialized replication storage', {
          module: ReplicationStorage.name,
          trace: trace,
          dur: formatDuration(operation.duration),
        });

        if (emit)
          this.events?.emit(
            StorageStartEvent.type,
            new StorageStartEvent({
              trace,
            }),
          );

        resolve(this);
      } catch (err) {
        const error = err instanceof Error ? err : new Error(String(err));
        reject(error);
      } finally {
        this.pending.start = null;
      }
    });

    this.pending.start = {
      promise,
      resolve: resolve as (value: ReplicationStorage) => void,
      reject,
    };

    return promise;
  }

  /**
   * Stop the ReplicationStorage instance.
   *
   * Flow:
   * - Disconnects from WebSocket
   * - Frees all currently open Resources
   * - Emits `StorageStopEvent`
   *
   * @param opts Configuration options
   *
   * @returns Promise resolving the `ReplicationStorage` instance once stopped.
   */
  public async stop(opts?: {
    trace?: Trace | null | undefined;
    emit?: boolean | null | undefined;
  }): Promise<this> {
    if (this.pending.stop) return this.pending.stop.promise as Promise<this>;

    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: StorageStopEvent.type,
      trace,
    });

    let resolve!: (value: this) => void;
    let reject!: (err: Error) => void;

    // biome-ignore lint/suspicious/noAsyncPromiseExecutor: Required.
    const promise = new Promise<this>(async (res, rej) => {
      resolve = res;
      reject = rej;
      try {
        // Disconnect from the remote instance.
        await this.wsc.disconnect();

        // Free all currently open Resources.
        await Promise.all(
          Array.from(this.open.values()).map(({ resource }) =>
            this.free(resource, { trace, emit: false }),
          ),
        );

        this.logger?.info('closed storage instance', {
          module: ReplicationStorage.name,
          trace,
          dur: formatDuration(operation.duration),
        });

        if (emit)
          this.events?.emit(
            StorageStopEvent.type,
            new StorageStopEvent({
              trace,
            }),
          );

        resolve(this);
      } catch (err) {
        const error = err instanceof Error ? err : new Error(String(err));
        reject(error);
      } finally {
        this.pending.stop = null;
      }
    });

    this.pending.stop = {
      promise,
      resolve: resolve as (value: ReplicationStorage) => void,
      reject,
    };
    return promise;
  }

  /**
   * Create a new Resource on the remote and replicate it locally.
   *
   * Flow:
   * - Sends HTTP POST to create Resource remotely
   * - Calls `get` to replicate the created Resource
   * - Emits `StorageCreateEvent`
   *
   * For Databases/Snapshots/Branches:
   * - Accepts `ByteStream`, `Uint8Array`, or `Selector` as contents
   *
   * For Namespaces:
   * - Does not accept any contents
   *
   * @param selector Selector of the Resource to create.
   * @param opts Creation options including contents.
   *
   * @returns Promise resolving the created Resource and its metadata.
   */
  public async create<const S extends Selector>(
    selector: S,
    opts?: CreateResourceOptions<S>,
  ): Promise<{
    resource: InstanceFor<S>;
    metadata: MetadataFor<S>;
  }> {
    const pending = this.pending.create.get(selector.key);
    if (pending)
      return pending.promise as Promise<{
        resource: InstanceFor<S>;
        metadata: MetadataFor<S>;
      }>;

    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: StorageCreateEvent.type,
      trace,
    });

    let resolve!: (value: { resource: InstanceFor<S>; metadata: MetadataFor<S> }) => void;
    let reject!: (err: Error) => void;

    let resource!: InstanceFor<S>;
    let metadata!: MetadataFor<S>;

    const promise = new Promise<{
      resource: InstanceFor<S>;
      metadata: MetadataFor<S>;
    }>(
      // biome-ignore lint/suspicious/noAsyncPromiseExecutor: Required.
      async (res, rej) => {
        resolve = res;
        reject = rej;

        try {
          const headers = {
            'X-Trace-Id': trace,
            ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
          };

          switch (selector.type) {
            case 'database':
            case 'snapshot':
            case 'branch': {
              const contents =
                (
                  opts as CreateResourceOptions<
                    Selector<'database' | 'snapshot' | 'branch'>
                  >
                )?.contents ?? SQLITE_FIXTURE;

              switch (true) {
                case contents instanceof ByteStream: {
                  const binary = await byteStreamToBinary(contents);
                  const buffer = uint8ArrayToArrayBuffer(binary);

                  const form = new FormData();
                  form.append('resource', selector.key);
                  form.append('contents', new File([buffer], selector.id));

                  // Create the Resource on the remote instance.
                  const response = await this.api.v1.resources
                    .$post(
                      {},
                      {
                        headers,
                        init: {
                          body: form,
                        },
                      },
                    )
                    .then(async (res) => ({
                      body: await parseApiResponse(res),
                      metadata: deserializeMetadata(
                        JSON.parse(
                          res.headers.get('x-metadata') ?? '{}',
                        ) as SerializedMetadataFor<
                          Selector<'database' | 'snapshot' | 'branch'>
                        >,
                      ),
                    }));

                  // Replicate the created Resource.
                  await this.get(selector, { trace, emit: false });

                  resource = (
                    selector instanceof Database
                      ? (selector as Database)
                      : new Database({
                          type: selector.type,
                          id: selector.id,
                          parent: selector.parent as Selector<'namespace' | 'database'>,
                          storage: this,
                        })
                  ) as InstanceFor<S>;

                  // Assign the `Storage` instance to the Resource.
                  resource.storage = this;

                  metadata = response.metadata as MetadataFor<S>;

                  break;
                }

                case contents instanceof Uint8Array: {
                  const buffer = uint8ArrayToArrayBuffer(contents);

                  const form = new FormData();
                  form.append('resource', selector.key);
                  form.append('contents', new File([buffer], selector.id));

                  // Create the Resource on the remote instance.
                  const response = await this.api.v1.resources
                    .$post(
                      {},
                      {
                        headers,
                        init: {
                          body: form,
                        },
                      },
                    )
                    .then(async (res) => ({
                      body: await parseApiResponse(res),
                      metadata: deserializeMetadata(
                        JSON.parse(
                          res.headers.get('x-metadata') ?? '{}',
                        ) as SerializedMetadataFor<
                          Selector<'database' | 'snapshot' | 'branch'>
                        >,
                      ),
                    }));

                  // Replicate the created Resource.
                  await this.get(selector, { trace, emit: false });

                  resource = (
                    selector instanceof Database
                      ? (selector as Database)
                      : new Database({
                          type: selector.type,
                          id: selector.id,
                          parent: selector.parent as Selector<'namespace' | 'database'>,
                          storage: this,
                        })
                  ) as InstanceFor<S>;

                  // Assign the `Storage` instance to the Resource.
                  resource.storage = this;

                  metadata = response.metadata as MetadataFor<S>;

                  break;
                }

                case contents instanceof Selector: {
                  const form = new FormData();
                  form.append('resource', selector.key);
                  form.append('contents', contents.key);

                  // Create the Resource on the remote instance.
                  const response = await this.api.v1.resources
                    .$post(
                      {},
                      {
                        headers,
                        init: {
                          body: form,
                        },
                      },
                    )
                    .then(async (res) => ({
                      body: await parseApiResponse(res),
                      metadata: deserializeMetadata(
                        JSON.parse(
                          res.headers.get('x-metadata') ?? '{}',
                        ) as SerializedMetadataFor<
                          Selector<'database' | 'snapshot' | 'branch'>
                        >,
                      ),
                    }));

                  // Replicate the created Resource.
                  await this.get(selector, { trace, emit: false });

                  resource = (
                    selector instanceof Database
                      ? (selector as Database)
                      : new Database({
                          type: selector.type,
                          id: selector.id,
                          parent: selector.parent as Selector<'namespace' | 'database'>,
                          storage: this,
                        })
                  ) as InstanceFor<S>;

                  // Assign the `Storage` instance to the Resource.
                  resource.storage = this;

                  metadata = response.metadata as MetadataFor<S>;

                  break;
                }

                default:
                  throw new Error(
                    'Contents must be provided either as `ByteStream`, `Uint8Array` or `Selector`',
                  );
              }

              break;
            }

            case 'namespace': {
              const form = new FormData();
              form.append('resource', selector.key);

              // Create the Resource on the remote instance.
              const response = await this.api.v1.resources
                .$post(
                  {},
                  {
                    headers,
                    init: {
                      body: form,
                    },
                  },
                )
                .then(async (res) => ({
                  body: await parseApiResponse(res),
                  metadata: deserializeMetadata(
                    JSON.parse(
                      res.headers.get('x-metadata') ?? '{}',
                    ) as SerializedMetadataFor<Selector<'namespace'>>,
                  ),
                }));

              // Replicate the created Resource.
              await this.get(selector, { trace, emit: false });

              resource = (
                selector instanceof Namespace
                  ? (selector as Namespace)
                  : new Namespace({
                      id: selector.id,
                      parent: selector.parent as Selector<'namespace'>,
                      storage: this,
                    })
              ) as InstanceFor<S>;

              // Assign the `Storage` instance to the Resource.
              resource.storage = this;

              metadata = response.metadata as MetadataFor<S>;

              break;
            }
          }

          this.logger?.info('created resource', {
            module: ReplicationStorage.name,
            resource: selector.key,
            trace: trace,
            dur: formatDuration(operation.duration),
          });

          if (emit)
            this.events?.emit(
              StorageCreateEvent.type,
              new StorageCreateEvent({
                resource: selector,
                trace,
              }),
            );

          resolve({
            resource: resource as InstanceFor<S>,
            metadata: metadata as MetadataFor<S>,
          });
        } catch (err) {
          const error = err instanceof Error ? err : new Error(String(err));
          reject(error);
        } finally {
          this.pending.create.delete(selector.key);
        }
      },
    );

    this.pending.create.set(selector.key, {
      promise: promise as Promise<{
        resource: InstanceFor<Selector>;
        metadata: MetadataFor<Selector>;
      }>,
      resolve: resolve as (value: {
        resource: InstanceFor<Selector>;
        metadata: MetadataFor<Selector>;
      }) => void,
      reject,
    });

    return promise;
  }

  /**
   * List Resources.
   *
   * Flow:
   * - Fetches list from remote via HTTP
   * - Emits `StorageListEvent`
   *
   * @param opts List options including optional parent filter.
   *
   * @returns Promise resolving the Metadata for the listed Resources.
   */
  public async list(opts?: {
    parent?: Selector<'namespace' | 'database'> | null | undefined;
    trace?: Trace | null | undefined;
    emit?: boolean | null | undefined;
  }): Promise<Array<DatabaseMetadata | NamespaceMetadata>> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: StorageListEvent.type,
      trace,
    });

    const parent = opts?.parent;

    const headers = {
      'X-Trace-Id': trace,
      ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
    };

    const res = await (parent
      ? this.api.v1.resources[':key{.*?}'].resources.$get(
          {
            param: {
              key: parent.key,
            },
          },
          {
            headers,
          },
        )
      : this.api.v1.resources.$get(
          {},
          {
            headers,
          },
        )
    )
      .then((res) =>
        parseApiResponse<{
          resources: Array<SerializedMetadataFor<Selector<'namespace' | 'database'>>>;
        }>(res),
      )
      .then(({ resources }) =>
        resources.map((resource) => deserializeMetadata(resource)),
      );

    this.logger?.info('listed resources', {
      module: ReplicationStorage.name,
      trace: trace,
      dur: formatDuration(operation.duration),
      parent: parent?.key ?? null,
      results: res.length.toString(),
    });

    if (emit)
      this.events?.emit(
        StorageListEvent.type,
        new StorageListEvent({
          trace,
          parent: parent ?? null,
          results: res.length,
        }),
      );

    return res;
  }

  /**
   * Check if a Resource exists.
   *
   * Flow (Resource open):
   * - Resolves `true` immediately
   * - Emits `StorageHasEvent`
   *
   * Flow (Resource not open):
   * - Checks existence on remote via HTTP
   * - Emits `StorageHasEvent`
   *
   * @param selector Selector of the Resource to check.
   * @param opts Options for checking the Resource.
   *
   * @returns Promise resolving a boolean indicating whether the Resource exists.
   */
  public async has(
    selector: Selector,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<boolean> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: StorageHasEvent.type,
      trace,
    });

    // If the Resource is open, we can assume it exists.
    const open = this.open.get(selector.key);
    if (open) {
      if (emit)
        this.events?.emit(
          StorageHasEvent.type,
          new StorageHasEvent({
            resource: selector,
            trace,
          }),
        );

      return true;
    }

    const headers = {
      'X-Trace-Id': trace,
      ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
    };

    const exists = await this.api.v1.resources[':key{.*?}']
      .$get(
        {
          param: {
            key: selector.key,
          },
        },
        {
          headers,
        },
      )
      .then((res) => parseApiResponse(res))
      .then(() => true)
      .catch(async (err) => {
        if (err instanceof ResourceNotFoundError) return false;

        throw err;
      });

    this.logger?.info('checked resource', {
      module: ReplicationStorage.name,
      resource: selector.key,
      trace: trace,
      dur: formatDuration(operation.duration),
    });

    if (emit)
      this.events?.emit(
        StorageHasEvent.type,
        new StorageHasEvent({
          resource: selector,
          trace,
        }),
      );

    return exists;
  }

  /**
   * Get a Resource, replicating it locally if not already open.
   *
   * Flow (already open):
   * - Returns open Resource and metadata immediately
   * - Emits `StorageGetEvent`
   *
   * Flow (not open - Databases/Snapshots/Branches):
   * - Creates inflight Transactions buffer
   * - Subscribes to Resource channel
   * - Fetches contents snapshot from remote via HTTP
   * - Writes contents to disk
   * - Opens connection through Driver
   * - Applies buffered Transactions received while replicating
   * - Adds to open map
   * - Emits `StorageGetEvent`
   *
   * Flow (not open - Namespaces):
   * - Subscribes to Resource channel
   * - Fetches metadata from remote via HTTP
   * - Adds to open map (no connection)
   * - Emits `StorageGetEvent`
   *
   * Buffer handling:
   * - Buffer cleared if `setContents`/`delete` occurs during replication
   * - Replication aborted and error thrown if buffer was cleared
   *
   * @param selector Selector of the Resource to get.
   * @param opts Options for getting the Resource.
   *
   * @returns Promise resolving the Resource and its metadata.
   */
  public async get<const S extends Selector>(
    selector: S,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<{
    resource: InstanceFor<S>;
    metadata: MetadataFor<S>;
  }> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: StorageGetEvent.type,
      trace,
    });

    // If the Resource is open, return it.
    const open = this.open.get(selector.key);
    if (open) {
      if (emit)
        this.events?.emit(
          StorageGetEvent.type,
          new StorageGetEvent({
            trace,
            resource: selector,
          }),
        );

      return {
        resource: open.resource as InstanceFor<S>,
        metadata: open.metadata as MetadataFor<S>,
      };
    }

    // If a get operation is already pending, return it.
    const pending = this.pending.get.get(selector.key);
    if (pending)
      return pending.promise as Promise<{
        resource: InstanceFor<S>;
        metadata: MetadataFor<S>;
      }>;

    let resolve!: (value: { resource: InstanceFor<S>; metadata: MetadataFor<S> }) => void;
    let reject!: (err: Error) => void;

    let resource!: InstanceFor<S>;
    let metadata!: MetadataFor<S>;

    const promise = new Promise<{
      resource: InstanceFor<S>;
      metadata: MetadataFor<S>;
    }>(
      // biome-ignore lint/suspicious/noAsyncPromiseExecutor: Required.
      async (res, rej) => {
        resolve = res;
        reject = rej;

        try {
          const headers = {
            'X-Trace-Id': trace,
            ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
          };

          switch (selector.type) {
            case 'database':
            case 'snapshot':
            case 'branch': {
              // Start buffering inflight transactions for the Resource while it is
              // being replicated.
              this.inflight.set(selector.key, []);

              // Subscribe to updates for the Resource.
              await this.wsc.join(selector.key, {
                timeout: 5_000,
                data: {
                  resource: selector.key,
                  token: this.token,
                },
              });

              let connection: Connection | null = null;

              try {
                const response = await this.api.v1.resources[':key{.*?}'].contents
                  .$get(
                    {
                      param: {
                        key: selector.key,
                      },
                    },
                    {
                      headers,
                    },
                  )
                  .then(async (res) => ({
                    contents: await parseApiBinaryResponse(res),
                    metadata: deserializeMetadata(
                      JSON.parse(
                        res.headers.get('x-metadata') ?? '{}',
                      ) as SerializedMetadataFor<
                        Selector<'database' | 'snapshot' | 'branch'>
                      >,
                    ),
                  }));

                const buffered = this.inflight.get(selector.key);

                // If the buffer was removed while replicating the Resource, which
                // occurs when the Resource had its contents replaced or was deleted,
                // reject the Promise.
                // TODO (@juriadams): Find a way to prevent throwing here.
                if (!buffered)
                  throw new Error('Replication was aborted. Please try again.');

                const dir = resolvePath(this.dir, selector.path);
                const path = resolvePath(dir, 'db.sqlite');

                // Create the directory for the Resource.
                await mkdir(dir, { recursive: true });

                // Write the contents to disk.
                const writer = createWriteStream(path);

                await pipeline(
                  Readable.fromWeb(
                    response.contents.stream as unknown as WebReadableStream,
                  ),
                  writer,
                );

                // Create a new Connection for the Resource.
                connection = await this.driver!.open(path, { trace });

                // Apply buffered transaction to the Resource.
                for (const { transaction } of buffered)
                  await connection.query(transaction, { trace });

                // Remove the buffer.
                this.inflight.delete(selector.key);

                resource = (
                  selector instanceof Database
                    ? selector
                    : new Database({
                        id: selector.id,
                        type: selector.type,
                        parent: selector.parent as Selector<
                          'namespace' | 'database'
                        > | null,
                        storage: this,
                      })
                ) as InstanceFor<S>;

                // Assign the `Storage` instance to the Resource.
                resource.storage = this;

                metadata = response.metadata as MetadataFor<S>;

                // Update the `modifiedAt` timestamp of the Resource.
                metadata.modifiedAt = new Date();

                // Add the Resource to the open map.
                this.open.set(selector.key, {
                  resource: resource as Database,
                  metadata: metadata as MetadataFor<S>,
                  connection,
                });
              } catch (err) {
                // Close connection if it was opened.
                if (connection)
                  await connection.close({ trace }).catch(() => {
                    // Ignore close errors.
                  });

                // Clean up directory.
                const dir = resolvePath(this.dir, selector.path);
                await rm(dir, { recursive: true, force: true }).catch(() => {
                  // Ignore deletion errors.
                });

                // Re-throw to outer handler.
                throw err;
              }

              break;
            }

            case 'namespace': {
              // Subscribe to updates for the Resource.
              await this.wsc.join(selector.key, {
                timeout: 5_000,
                data: {
                  resource: selector.key,
                  token: this.token,
                },
              });

              const response = await this.api.v1.resources[':key{.*?}'].metadata
                .$get(
                  {
                    param: {
                      key: selector.key,
                    },
                  },
                  {
                    headers,
                  },
                )
                .then((res) =>
                  parseApiResponse<{ metadata: SerializedMetadataFor<S> }>(res),
                );

              resource = (
                selector instanceof Namespace
                  ? selector
                  : new Namespace({
                      id: selector.id,
                      parent: selector.parent as Selector<'namespace'> | null,
                      storage: this,
                    })
              ) as InstanceFor<S>;

              metadata = deserializeMetadata(response.metadata) as MetadataFor<S>;

              // Assign the `Storage` instance to the Resource.
              resource.storage = this;

              // Add the Resource to the open map.
              this.open.set(selector.key, {
                resource: resource as Namespace,
                metadata,
                connection: null,
              });

              break;
            }
          }

          this.logger?.info('finished replicating resource', {
            module: ReplicationStorage.name,
            resource: selector.key,
            trace: trace,
            dur: formatDuration(operation.duration),
          });

          if (emit)
            this.events?.emit(
              StorageGetEvent.type,
              new StorageGetEvent({
                trace,
                resource: selector,
              }),
            );

          resolve({
            resource: resource as InstanceFor<S>,
            metadata: metadata as MetadataFor<S>,
          });
        } catch (err) {
          const error = err instanceof Error ? err : new Error(String(err));

          // Reject the pending operation.
          reject(error);

          // Remove the buffer.
          this.inflight.delete(selector.key);

          // Unsubscribe from updates for the Resource.
          await this.wsc
            .leave(selector.key, {
              timeout: 5_000,
            })
            .catch((err) => {
              const error = err instanceof Error ? err : new Error(String(err));

              this.logger?.error('failed to unsubscribe from updates for resource', {
                module: ReplicationStorage.name,
                resource: selector.key,
                trace: trace,
                error: serializeError(error),
              });
            });
        } finally {
          this.pending.get.delete(selector.key);
        }
      },
    );

    this.pending.get.set(selector.key, {
      promise: promise as Promise<{
        resource: InstanceFor<Selector>;
        metadata: MetadataFor<Selector>;
      }>,
      resolve: resolve as (value: {
        resource: InstanceFor<Selector>;
        metadata: MetadataFor<Selector>;
      }) => void,
      reject,
    });

    return promise;
  }

  /**
   * Get the metadata of a Resource.
   *
   * Flow (Resource open):
   * - Returns cached metadata immediately
   * - Emits `ResourceGetMetadataEvent`
   *
   * Flow (Resource not open):
   * - Fetches metadata from remote via HTTP
   * - Returns the metadata
   * - Emits `ResourceGetMetadataEvent`
   *
   * @param selector Selector of the Resource to get the metadata of.
   * @param opts Options for getting the metadata of the Resource.
   *
   * @returns Promise resolving the metadata of the Resource.
   */
  public async getMetadata<const S extends Selector>(
    selector: S,
    opts?: { trace?: Trace | null | undefined; emit?: boolean | null | undefined },
  ): Promise<MetadataFor<S>> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: ResourceGetMetadataEvent.type,
      trace,
    });

    // If the Resource its open, return its metadata.
    const open = this.open.get(selector.key);
    if (open) {
      if (emit)
        this.events?.emit(
          ResourceGetMetadataEvent.type,
          new ResourceGetMetadataEvent({ resource: selector, trace }),
        );

      return open.metadata as MetadataFor<S>;
    }

    // If a getMetadata operation is already pending, return it.
    const pending = this.pending.getMetadata.get(selector.key);
    if (pending) return pending.promise as Promise<MetadataFor<S>>;

    let resolve!: (value: MetadataFor<S>) => void;
    let reject!: (err: Error) => void;

    const promise = new Promise<MetadataFor<S>>(
      // biome-ignore lint/suspicious/noAsyncPromiseExecutor: Required.
      async (res, rej) => {
        resolve = res;
        reject = rej;

        try {
          const headers = {
            'X-Trace-Id': trace,
            ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
          };

          const response = await this.api.v1.resources[':key{.*?}'].metadata
            .$get(
              {
                param: {
                  key: selector.key,
                },
              },
              {
                headers,
              },
            )
            .then((res) => parseApiResponse<{ metadata: SerializedMetadataFor<S> }>(res));

          const metadata = deserializeMetadata(response.metadata) as MetadataFor<S>;

          this.logger?.info('retrieved resource metadata', {
            module: ReplicationStorage.name,
            resource: selector.key,
            trace: trace,
            dur: formatDuration(operation.duration),
          });

          if (emit)
            this.events?.emit(
              ResourceGetMetadataEvent.type,
              new ResourceGetMetadataEvent({ resource: selector, trace }),
            );

          resolve(metadata);
        } catch (err) {
          const error = err instanceof Error ? err : new Error(String(err));
          reject(error);
        } finally {
          this.pending.getMetadata.delete(selector.key);
        }
      },
    );

    this.pending.getMetadata.set(selector.key, {
      promise: promise as Promise<MetadataFor<Selector>>,
      resolve: resolve as (value: MetadataFor<Selector>) => void,
      reject,
    });

    return promise;
  }

  /**
   * Get the contents of a Resource.
   *
   * Flow (Resource open):
   * - Gets contents from the replicated Resource
   * - Returns immediately with the cached metadata
   * - Emits `ResourceGetContentsEvent`
   *
   * Flow (Resource not open):
   * - Invokes `get` to replicate the Resource
   * - Gets contents from the replicated Resource
   * - Emits `ResourceGetContentsEvent`
   *
   * @param selector Selector of the Resource to get the contents of.
   * @param opts Options for getting the contents of the Resource.
   *
   * @returns Promise resolving the contents and metadata of the Resource.
   */
  public async getContents(
    selector: Selector<'database' | 'snapshot' | 'branch'>,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<{
    contents: ByteStream;
    metadata: DatabaseMetadata;
  }> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: ResourceGetContentsEvent.type,
      trace,
    });

    // If the Resource is open, return the replicated contents.
    const open = this.open.get(selector.key);
    if (open && open.connection) {
      const contents = await open.connection.getContents();

      if (emit)
        this.events?.emit(
          ResourceGetContentsEvent.type,
          new ResourceGetContentsEvent({ resource: selector, trace }),
        );

      return {
        contents,
        metadata: open.metadata as DatabaseMetadata,
      };
    }

    let resolve!: (value: { contents: ByteStream; metadata: DatabaseMetadata }) => void;
    let reject!: (err: Error) => void;

    let contents!: ByteStream;
    let metadata!: DatabaseMetadata;

    const promise = new Promise<{
      contents: ByteStream;
      metadata: DatabaseMetadata;
    }>(
      // biome-ignore lint/suspicious/noAsyncPromiseExecutor: Required.
      async (res, rej) => {
        resolve = res;
        reject = rej;

        try {
          // Replicate the Resource to open a connection.
          await this.get(selector, { trace, emit: false });

          // Get the opened resource.
          const open = this.open.get(selector.key);
          if (!open || !open.connection) {
            throw new Error('Failed to replicate resource.');
          }

          contents = await open.connection.getContents();
          metadata = open.metadata as DatabaseMetadata;

          this.logger?.info('retrieved resource contents', {
            module: ReplicationStorage.name,
            resource: selector.key,
            trace: trace,
            dur: formatDuration(operation.duration),
            size: contents.length.toString(),
          });

          if (emit)
            this.events?.emit(
              ResourceGetContentsEvent.type,
              new ResourceGetContentsEvent({ resource: selector, trace }),
            );

          resolve({ contents, metadata });
        } catch (err) {
          const error = err instanceof Error ? err : new Error(String(err));
          reject(error);
        }
      },
    );

    return promise;
  }

  /**
   * Update the contents of a Resource.
   *
   * Flow (Resource not open):
   * - Sends HTTP PUT to update contents remotely
   * - Resolves immediately (no WebSocket broadcast expected)
   * - Emits `ResourceSetContentsEvent`
   *
   * Flow (Resource open):
   * - Sends HTTP PUT to update contents remotely
   * - Promise remains pending (waits for WebSocket broadcast)
   * - WS handler receives broadcast:
   *   - Closes the connection
   *   - Removes from open map
   *   - Deletes directory
   *   - Replicates Resource fresh by invoking `get`
   *   - Resolves pending promise
   *   - Emits `ResourceSetContentsEvent`
   *
   * Event emission:
   * - Non-open: Emitted in `setContents` method
   * - Open: Emitted in WebSocket handler (prevents double emission)
   *
   * @param selector Selector of the Resource to update the contents of.
   * @param contents New contents as `ByteStream`, `Uint8Array`, or `Selector`.
   * @param opts Options for updating the contents of the Resource.
   *
   * @returns Promise resolving when the contents of the Resource have been updated.
   */
  public async setContents(
    selector: Selector<'database' | 'snapshot' | 'branch'>,
    contents: ByteStream | Uint8Array | Selector<'database' | 'snapshot' | 'branch'>,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: ResourceSetContentsEvent.type,
      trace,
    });

    // If a setContents operation is already pending, return it.
    const pending = this.pending.setContents.get(selector.key);
    if (pending) return pending.promise;

    // Check if resource is currently open BEFORE sending the request.
    // This is important because after the HTTP request completes, the
    // WebSocket broadcast may have already been received and cleaned up
    // the resource, making it impossible to distinguish between "was never
    // open" and "was open but handler cleaned it up".
    const open = this.open.has(selector.key);

    let resolve!: () => void;
    let reject!: (err: Error) => void;

    const promise = new Promise<void>(
      // biome-ignore lint/suspicious/noAsyncPromiseExecutor: Required.
      async (res, rej) => {
        resolve = res;
        reject = rej;

        try {
          const headers = {
            'X-Trace-Id': trace,
            ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
          };

          // Prepare form data based on contents type.
          const form = new FormData();

          switch (true) {
            case contents instanceof ByteStream: {
              const binary = await byteStreamToBinary(contents);
              const buffer = uint8ArrayToArrayBuffer(binary);

              form.append('resource', selector.key);
              form.append('contents', new File([buffer], selector.id));

              break;
            }
            case contents instanceof Uint8Array: {
              const buffer = uint8ArrayToArrayBuffer(contents);

              form.append('resource', selector.key);
              form.append('contents', new File([buffer], selector.id));

              break;
            }

            case contents instanceof Selector: {
              form.append('resource', selector.key);
              form.append('contents', contents.key);

              break;
            }

            default:
              throw new Error(
                'Contents must be provided either as `ByteStream`, `Uint8Array`, or `Selector`.',
              );
          }

          // Send HTTP request to remote.
          await this.api.v1.resources[':key{.*?}'].contents
            .$put(
              {
                param: {
                  key: selector.key,
                },
              },
              {
                headers,
                init: {
                  body: form,
                },
              },
            )
            .then((res) => parseApiResponse(res));

          // If the Resource was NOT open initially, we need to handle
          // event emission and resolution ourselves. The WebSocket
          // broadcast handler will only forward events for resources
          // that weren't open on this instance.
          if (!open) {
            this.logger?.info('updated resource contents', {
              module: ReplicationStorage.name,
              resource: selector.key,
              trace: trace,
              dur: formatDuration(operation.duration),
            });

            if (emit)
              this.events?.emit(
                ResourceSetContentsEvent.type,
                new ResourceSetContentsEvent({ resource: selector, trace }),
              );

            resolve();

            // Clean up the pending entry.
            this.pending.setContents.delete(selector.key);
          }

          // If resource was open initially, promise remains pending.
          // It will be resolved by WS handler after re-replication.
        } catch (err) {
          const error = err instanceof Error ? err : new Error(String(err));

          // Clean up the pending entry on errors.
          this.pending.setContents.delete(selector.key);

          reject(error);
        }
      },
    );

    this.pending.setContents.set(selector.key, {
      promise,
      resolve,
      reject,
    });

    return promise;
  }

  /**
   * Execute a Transaction on a Resource.
   *
   * Flow (read-only query on open Resource):
   * - Executes directly on locally replicated Resource
   * - Returns results immediately
   * - Emits `ResourceTransactionEvent`
   *
   * Flow (write query on open Resource):
   * - Sends query via WebSocket request
   * - Promise remains pending (waits for WebSocket broadcast)
   * - WS handler receives broadcast:
   *   - Applies transaction to local connection
   *   - Updates the `modifiedAt` timestamp of the Resource
   *   - Resolves pending promise with results
   *   - Emits `ResourceTransactionEvent`
   *
   * Flow (query on non-open resource):
   * - Sends query via WebSocket request
   * - Resolves immediately from response (no broadcast sent)
   * - Emits `ResourceTransactionEvent`
   * - Kicks off background replication for future queries
   *
   * Event emission:
   * - Read-only local: Emitted in `query` method
   * - Non-open: Emitted in `query` method
   * - Write on open: Emitted in WebSocket handler
   *
   * Query ordering:
   * - WebSocket FIFO guarantees proper ordering
   * - Pending map keyed by trace (allows concurrent queries)
   *
   * @param selector Selector of the Resource to query.
   * @param transaction Transaction to execute.
   * @param opts Options for querying the Resource.
   *
   * @returns Promise resolving the results of the Transaction.
   */
  public async query<
    T extends ReadonlyArray<RowObject | RowValues> = ReadonlyArray<RowObject | RowValues>,
  >(
    selector: Selector<'database' | 'snapshot' | 'branch'>,
    transaction: Transaction,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<TransactionResult<T>> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: ResourceTransactionEvent.type,
      trace,
    });

    // Check if resource is open.
    let open = this.open.get(selector.key);

    // Optimization: For read-only queries on open resources, execute locally.
    if (open && open.connection) {
      const writes = transaction.statements.some(isWrite);

      if (!writes) {
        // Execute read-only query directly on local connection.
        const res = await open.connection.query<T>(transaction, { trace });

        this.logger?.info('executed read-only query on replicated resource', {
          module: ReplicationStorage.name,
          resource: selector.key,
          trace: trace,
          dur: formatDuration(operation.duration),
        });

        if (emit)
          this.events?.emit(
            ResourceTransactionEvent.type,
            new ResourceTransactionEvent({ resource: selector, transaction, trace }),
          );

        return res;
      }
    }

    // For writes or non-open resources, go through the remote instance.

    // Validate a transaction with this trace is not already pending.
    const resourcePending = this.pending.query.get(selector.key);
    if (resourcePending?.has(trace)) {
      throw new Error(
        `Transaction with trace \`${trace}\` is already pending for resource \`${selector.key}\`.`,
      );
    }

    let resolve!: (value: TransactionResult<T>) => void;
    let reject!: (err: Error) => void;

    const promise = new Promise<TransactionResult<T>>(
      // biome-ignore lint/suspicious/noAsyncPromiseExecutor: Required.
      async (res, rej) => {
        resolve = res;
        reject = rej;

        try {
          const { results } = await this.wsc
            .request({
              key: ResourceTransactionEvent.type,
              timeout: 10_000,
              data: {
                resource: selector.key,
                transaction,
                trace,
              },
            })
            .catch((err) => {
              // Handle ResourceNotFoundError from remote.
              // TODO (@juriadams): This is kinda hacky and might hide other errors.
              if (err.name === 'ResourceNotFoundError')
                throw new ResourceNotFoundError(selector);

              throw err;
            });

          // Revalidate open state after the response was received. The state
          // might change during the async operation, caused by a `free`,
          // `delete`, or `setContents` operation.
          open = this.open.get(selector.key);

          // If the Resource is NOT open, resolve immediately.
          if (!open) {
            this.logger?.info('executed query on remote resource', {
              module: ReplicationStorage.name,
              resource: selector.key,
              trace: trace,
              dur: formatDuration(operation.duration),
            });

            if (emit)
              this.events?.emit(
                ResourceTransactionEvent.type,
                new ResourceTransactionEvent({ resource: selector, transaction, trace }),
              );

            // Kick off replication in background for future queries.
            this.get(selector, { trace, emit: false }).catch((err) =>
              this.onError?.(new UnexpectedErrorEvent({ trace, error: err })),
            );

            resolve(results as TransactionResult<T>);

            // Clean up the pending entry.
            this.pending.query.get(selector.key)?.delete(trace);

            // If no more pending queries for this Resource, remove
            // the resource map.
            if (this.pending.query.get(selector.key)?.size === 0) {
              this.pending.query.delete(selector.key);
            }
          }

          // If resource IS open, the promise remains pending.
          // It will be resolved by the WS handler after the Transaction
          // was applied both on the remote and again locally.
        } catch (err) {
          const error = err instanceof Error ? err : new Error(String(err));

          // Clean up the pending entry on errors.
          this.pending.query.get(selector.key)?.delete(trace);

          // If no more pending queries for this Resource, remove
          // the resource map.
          if (this.pending.query.get(selector.key)?.size === 0) {
            this.pending.query.delete(selector.key);
          }

          reject(error);
        }
      },
    );

    // Ensure the Resource map exists.
    if (!this.pending.query.has(selector.key)) {
      this.pending.query.set(selector.key, new Map());
    }

    this.pending.query.get(selector.key)!.set(trace, {
      promise: promise as Promise<
        TransactionResult<ReadonlyArray<RowObject | RowValues>>
      >,
      resolve: resolve as (
        value: TransactionResult<ReadonlyArray<RowObject | RowValues>>,
      ) => void,
      reject,
    });

    return promise;
  }

  /**
   * Free a Resource, closing its connection and cleaning up the local state.
   *
   * Flow (Resource not open):
   * - Returns immediately (nothing to free)
   * - Emits `StorageFreeEvent`
   *
   * Flow (Resource open):
   * - Waits for all pending Operations to complete
   * - Closes the connection
   * - Removes from open map
   * - Deletes replicated state
   * - Clears inflight buffer
   * - Leaves channel
   * - Emits `StorageFreeEvent`
   *
   * Pending operations awaited:
   * - `query`, `get`, `create`, `getContents`, `setContents`, `getMetadata`
   * - Errors from pending operations are ignored
   *
   * @param selector Selector of the Resource to free.
   * @param opts Options for freeing the Resource.
   *
   * @returns Promise resolving when the Resource has been freed.
   */
  public async free(
    selector: Selector,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: StorageFreeEvent.type,
      trace,
    });

    // If the Resource is not open, simply emit and return.
    let open = this.open.get(selector.key);

    if (!open) {
      if (emit)
        this.events?.emit(
          StorageFreeEvent.type,
          new StorageFreeEvent({
            resource: selector,
            trace,
          }),
        );

      return;
    }

    // If already pending, return existing promise.
    const pending = this.pending.free.get(selector.key);
    if (pending) return pending.promise;

    let resolve!: () => void;
    let reject!: (err: Error) => void;

    const promise = new Promise<void>(
      // biome-ignore lint/suspicious/noAsyncPromiseExecutor: Required.
      async (res, rej) => {
        resolve = res;
        reject = rej;

        try {
          // Await pending queries for the Resource.
          const queries = this.pending.query.get(selector.key);
          if (queries) {
            await Promise.all(Array.from(queries.values()).map((p) => p.promise)).catch(
              () => {
                // Ignore errors from pending operations.
              },
            );
          }

          // Await all other pending operations in parallel.
          await Promise.all(
            [
              this.pending.get.get(selector.key)?.promise.catch(() => {}),
              this.pending.create.get(selector.key)?.promise.catch(() => {}),
              this.pending.getContents.get(selector.key)?.promise.catch(() => {}),
              this.pending.setContents.get(selector.key)?.promise.catch(() => {}),
              this.pending.getMetadata.get(selector.key)?.promise.catch(() => {}),
            ].filter(Boolean),
          ).catch(() => {
            // Ignore errors from pending operations.
          });

          // Revalidate open state after awaiting pending operations. The state
          // might change during the async operations, caused by a `free`,
          // `delete`, or `setContents` operation.
          open = this.open.get(selector.key);

          // If resource was already freed or deleted, just emit and return.
          if (!open) {
            if (emit)
              this.events?.emit(
                StorageFreeEvent.type,
                new StorageFreeEvent({
                  resource: selector,
                  trace,
                }),
              );

            resolve();

            return;
          }

          // Close the connection if it exists.
          if (open.connection) {
            await open.connection.close({ trace }).catch(() => {
              // Ignore close errors.
            });
          }

          // Remove from open map.
          this.open.delete(selector.key);

          // Delete replicated state for the Resource.
          if (selector.type !== 'namespace') {
            const dir = resolvePath(this.dir, selector.path);
            await rm(dir, { recursive: true, force: true }).catch(() => {
              // Ignore deletion errors.
            });
          }

          // Clear inflight buffer for this resource.
          this.inflight.delete(selector.key);

          // Leave the channel if subscribed.
          if (this.wsc.channels.has(selector.key)) {
            await this.wsc
              .leave(selector.key, {
                timeout: 5_000,
              })
              .catch(() => {
                // Ignore unsubscribe errors.
              });
          }

          this.logger?.info('freed resource', {
            module: ReplicationStorage.name,
            resource: selector.key,
            trace: trace,
            dur: formatDuration(operation.duration),
          });

          if (emit)
            this.events?.emit(
              StorageFreeEvent.type,
              new StorageFreeEvent({
                resource: selector,
                trace,
              }),
            );

          resolve();
        } catch (err) {
          const error = err instanceof Error ? err : new Error(String(err));
          reject(error);
        } finally {
          this.pending.free.delete(selector.key);
        }
      },
    );

    this.pending.free.set(selector.key, {
      promise,
      resolve,
      reject,
    });

    return promise;
  }

  /**
   * Delete a Resource from the remote and clean up the local state.
   *
   * Flow (Resource not open):
   * - Sends HTTP DELETE to remote
   * - Resolves immediately (no WebSocket broadcast expected)
   * - Emits `StorageDeleteEvent`
   *
   * Flow (Resource open):
   * - Sends HTTP DELETE to remote
   * - Promise remains pending (waits for WebSocket broadcast)
   * - WS handler receives broadcast:
   *   - Closes connection
   *   - Removes from open map
   *   - Rejects all pending operations for this Resource
   *   - Deletes replicated state
   *   - Clears inflight buffer
   *   - Leaves channel
   *   - Resolves pending Promise
   *   - Emits `StorageDeleteEvent`
   *
   * Event emission:
   * - Non-open: Emitted in `delete` method
   * - Open: Emitted in WebSocket handler
   *
   * Pending operations rejected:
   * - `query`, `get`, `create`, `getContents`, `setContents`, `getMetadata`, `free`
   * - Rejected with ResourceNotFoundError
   *
   * @param selector Selector of the Resource to delete.
   * @param opts Options for deleting the Resource.
   *
   * @returns Promise resolving when the Resource has been deleted.
   */
  public async delete(
    selector: Selector,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: StorageDeleteEvent.type,
      trace,
    });

    // If already pending, return existing promise.
    const pending = this.pending.delete.get(selector.key);
    if (pending) return pending.promise;

    // Check if resource is currently open BEFORE sending the request.
    // This is important because after the HTTP request completes, the
    // WebSocket broadcast may have already been received and cleaned up
    // the resource, making it impossible to distinguish between "was never
    // open" and "was open but handler cleaned it up".
    const open = this.open.has(selector.key);

    let resolve!: () => void;
    let reject!: (err: Error) => void;

    const promise = new Promise<void>(
      // biome-ignore lint/suspicious/noAsyncPromiseExecutor: Required.
      async (res, rej) => {
        resolve = res;
        reject = rej;

        try {
          const headers = {
            'X-Trace-Id': trace,
            ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
          };

          // Delete the Resource on the remote instance.
          await this.api.v1.resources[':key{.*?}']
            .$delete(
              {
                param: {
                  key: selector.key,
                },
              },
              {
                headers,
              },
            )
            .then((res) => parseApiResponse(res));

          // If the Resource was NOT open initially, we need to handle
          // cleanup ourselves (leave channel, emit event, resolve).
          // The WebSocket broadcast handler will only forward events for
          // resources that weren't open on this instance.
          if (!open) {
            // Leave the channel if we're subscribed.
            if (this.wsc.channels.has(selector.key)) {
              await this.wsc
                .leave(selector.key, {
                  timeout: 5_000,
                })
                .catch(() => {
                  // Ignore unsubscribe errors.
                });
            }

            this.logger?.info('deleted resource', {
              module: ReplicationStorage.name,
              resource: selector.key,
              trace: trace,
              dur: formatDuration(operation.duration),
            });

            if (emit)
              this.events?.emit(
                StorageDeleteEvent.type,
                new StorageDeleteEvent({ resource: selector, trace }),
              );

            resolve();

            // Clean up the pending entry.
            this.pending.delete.delete(selector.key);
          }

          // If resource was open initially, promise remains pending.
          // It will be resolved by WS handler after cleanup.
        } catch (err) {
          const error = err instanceof Error ? err : new Error(String(err));

          // Clean up the pending entry on errors.
          this.pending.delete.delete(selector.key);

          reject(error);
        }
      },
    );

    this.pending.delete.set(selector.key, {
      promise,
      resolve,
      reject,
    });

    return promise;
  }
}
