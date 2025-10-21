import { client } from '@hive/api';
import { parseApiBinaryResponse, parseApiResponse } from '@hive/api/response';
import { Database, type DatabaseMetadata } from '@hive/sdk/database';
import type { Driver } from '@hive/sdk/driver';
import { NetworkError, ResourceNotFoundError, serializeError } from '@hive/sdk/errors';
import {
  EventEmitter,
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

export type RemoteStorageReplicationConfig = {
  /**
   * Storage instance to use for managing replicated state.
   *
   * When provided, contents of replicated Resources will be stored in this
   * storage instance and be kept up to date via subscribing to a realtime
   * event stream of changes from the configured remote instance.
   *
   * @example
   * ```ts
   * new RemoteStorage({
   *   remote: 'http://localhost:3000/api',
   *   replication: {
   *     storage: new MemoryStorage(),
   *   },
   * });
   * ```
   *
   * @example
   * ```ts
   * new RemoteStorage({
   *   remote: 'http://localhost:3000/api',
   *   replication: {
   *     storage: new DiskStorage({ dir: '.replicated' }),
   *   },
   * });
   * ```
   */
  storage: Storage;
};

export type RemoteStorageConfig = {
  /**
   * Address to reach the API of the remote `Server` instance at.
   *
   * The `RemoteStorage` will automatically append the API version to the
   * configured address.
   *
   * @example
   * ```ts
   * new RemoteStorage({
   *   remote: 'http://localhost:3000/api',
   *   //   => 'http://localhost:3000/api/v1'
   * });
   * ```
   *
   * @example
   * ```ts
   * new RemoteStorage({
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
   * Replication configuration.
   *
   * @example
   * ```ts
   * new RemoteStorage({
   *   remote: 'http://localhost:3000/api',
   *   replication: {
   *     storage: new MemoryStorage(),
   *   },
   * });
   * ```
   *
   * @default null
   */
  replication?: RemoteStorageReplicationConfig | null | undefined;

  /**
   * Fetch function to use for making HTTP requests.
   *
   * @default fetch
   */
  fetch?: typeof fetch | null | undefined;

  /**
   * Transport layer to use for communicating with the remote instance.
   *
   * @default 'http'
   */
  transport?: 'http' | 'ws' | null | undefined;
};

export class RemoteStorage extends Storage {
  public static readonly name = 'remote-storage';

  /**
   * Address to reach the remote `Server` instance at.
   */
  private readonly remote: string;

  /**
   * Token to use for authentication.
   */
  private readonly token: string | null = null;

  /**
   * Transport layer to use for communicating with the remote instance.
   */
  public transport: 'http' | 'ws' | null | undefined;

  /**
   * If configured, a WebSocketClient instance to use for communicating with
   * the remote instance.
   */
  public wsc: WebSocketClient<Protocol> | null = null;

  /**
   * Replication configuration.
   */
  public readonly replication: RemoteStorageReplicationConfig | null = null;

  /**
   * Fetch function to use for making HTTP requests.
   */
  private fetch: typeof fetch;

  /**
   * Driver instance wrapping a runtime-specific implementation of SQLite.
   */
  private driver: Driver | null = null;

  /**
   * EventEmitter instance to use for emitting events.
   */
  private events: EventEmitter<EventMap> | null = null;

  /**
   * Logger instance to use for logging.
   */
  private logger: Logger | null = null;

  /**
   * Error handler to invoke with any errors which might occur during
   * background tasks.
   */
  private onError: ((event: UnexpectedErrorEvent) => void) | null = null;

  /**
   * Map keeping track of all operations awaiting confirmation from the
   * remote `Hive` instance.
   *
   * Each registered operation must include a cleanup Timer that will reject
   * the operation after a timeout has been reached. This prevents memory
   * from growing unchecked when a large number of operations are pending.
   */
  private readonly pending: {
    [ResourceTransactionEvent.type]: Map<
      string,
      { resolve: () => void; reject: (error: Error) => void }
    >;
    [ResourceSetContentsEvent.type]: Map<
      string,
      { resolve: () => void; reject: (error: Error) => void }
    >;
    [StorageDeleteEvent.type]: Map<
      string,
      { resolve: () => void; reject: (error: Error) => void }
    >;
  } = {
    [ResourceTransactionEvent.type]: new Map(),
    [ResourceSetContentsEvent.type]: new Map(),
    [StorageDeleteEvent.type]: new Map(),
  };

  /**
   * Buffer of inflight transactions received while a Resource is being
   * replicated. A key exists in this Map only while buffering inflight
   * transactions for that Resource; after draining, the entry is removed.
   */
  public inflight = new Map<string, Array<SerializedResourceTransactionEvent>>();

  /**
   * Register a pending operation awaiting confirmation via WebSocket event.
   * A 10s timeout is applied; on timeout, the pending is rejected, removed
   * and the provided onTimeout callback is executed.
   */
  private registerPending(
    kind: keyof typeof this.pending,
    trace: string,
    onTimeout?: () => void | Promise<void>,
  ): { confirmation: Promise<void> } {
    let timeout: ReturnType<typeof setTimeout> | null = null;

    const confirmation = new Promise<void>((resolve, reject) => {
      timeout = setTimeout(() => {
        this.pending[kind].delete(trace);

        const error = new NetworkError(
          'Did not receive Transaction confirmation in time (10s).',
        );

        this.logger?.error('did not receive operation confirmation in time', {
          module: RemoteStorage.name,
          trace: trace,
          err: JSON.stringify(serializeError(error)),
        });

        // Execute the provided timeout handler (best-effort)
        try {
          onTimeout?.();
        } catch (err) {
          this.onError?.(
            new UnexpectedErrorEvent({
              trace,
              error: err instanceof Error ? err : new Error(String(err)),
            }),
          );
        }

        reject(error);
      }, 10_000);

      this.pending[kind].set(trace, {
        resolve: () => {
          if (timeout) clearTimeout(timeout);
          this.pending[kind].delete(trace);

          resolve();
        },
        reject: (error: Error) => {
          if (timeout) clearTimeout(timeout);
          this.pending[kind].delete(trace);

          reject(error);
        },
      });
    });

    return { confirmation };
  }

  private resolvePending(kind: keyof typeof this.pending, trace: string) {
    const pending = this.pending[kind].get(trace);
    if (!pending) return;

    this.pending[kind].delete(trace);

    pending.resolve();
  }

  private rejectPending(kind: keyof typeof this.pending, trace: string, error: Error) {
    const pending = this.pending[kind].get(trace);
    if (!pending) return;

    this.pending[kind].delete(trace);

    pending.reject(error);
  }

  /**
   * ApiClient instance to use for interacting with the remote `Hive`
   * instance through its REST API.
   */
  private readonly api: ReturnType<typeof client>;

  /**
   * If starting, a Reference to the Promise resolving to the RemoteStorage
   * instance once it has been started.
   */
  private starting: Promise<this> | null = null;

  /**
   * If stopping, a Reference to the Promise resolving to the RemoteStorage
   * instance once it has been stopped.
   */
  private stopping: Promise<this> | null = null;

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
      resource: Database | Namespace;
      metadata: DatabaseMetadata | NamespaceMetadata;
    }
  >();

  constructor(config: RemoteStorageConfig) {
    super();

    this.remote = config.remote;
    this.token = config.token ?? null;
    this.fetch = config.fetch ?? fetch;
    this.transport = config.transport ?? 'http';
    this.replication = config.replication
      ? {
          storage: config.replication.storage,
        }
      : null;

    this.api = client(this.remote);
  }

  public async start(
    opts: Omit<StorageStartOptions, 'driver' | 'logger' | 'onError'> & {
      driver?: StorageStartOptions['driver'] | null | undefined;
      logger?: StorageStartOptions['logger'] | null | undefined;
      onError?: StorageStartOptions['onError'] | null | undefined;
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<this> {
    if (this.starting) return this.starting;

    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: StorageStartEvent.type,
      trace,
    });

    if (!opts.events)
      throw new Error(
        'An EventEmitter instance is required by the RemoteStorage. Please provide it when initializing the Hive instance.',
      );

    this.driver = opts.driver ?? null;
    this.events = opts.events;
    this.logger = opts.logger ?? null;
    this.onError = opts.onError ?? null;

    // biome-ignore lint/suspicious/noAsyncPromiseExecutor: Required.
    this.starting = new Promise<this>(async (resolve, reject) => {
      try {
        // If the transport is set to 'ws', or if replication is enabled,
        // create a new WebSocketClient.
        if ((this.transport === 'ws' || this.replication) && !this.wsc) {
          this.wsc = new WebSocketClient<Protocol>({
            url: `${this.remote}/v1/stream`,
            onError: ({ error }) =>
              this.onError?.(new UnexpectedErrorEvent({ trace, error })),
          });

          this.wsc.on('disconnect', async () => {
            // If cleanup is already in progress, return the existing promise.
            if (this.cleanup) return this.cleanup;

            const trace = crypto.randomUUID();
            const operation = new Operation({ trace });

            this.logger?.warn('connection closed, cleaning up', {
              module: RemoteStorage.name,
              trace: trace,
              dur: formatDuration(operation.duration),
              remote: this.remote,
            });

            // Reject all pending operations to prevent hangs and leaks.
            const err = new NetworkError('Connection to the Remote has been closed.');

            for (const [, pending] of this.pending[ResourceTransactionEvent.type])
              pending.reject(err);
            this.pending[ResourceTransactionEvent.type].clear();

            for (const [, pending] of this.pending[ResourceSetContentsEvent.type])
              pending.reject(err);
            this.pending[ResourceSetContentsEvent.type].clear();

            for (const [, pending] of this.pending[StorageDeleteEvent.type])
              pending.reject(err);
            this.pending[StorageDeleteEvent.type].clear();

            // Clear any inflight buffers.
            this.inflight.clear();

            // Track the cleanup operation to prevent races
            this.cleanup = Promise.all(
              Array.from(this.open.values()).map(({ resource }) =>
                this.free(resource, { trace, emit: false }),
              ),
            )
              .then(() => undefined)
              .finally(() => {
                this.cleanup = null;
              });

            return this.cleanup;
          });

          this.wsc.on('message', async ({ channel, key, data }) => {
            // Event flow semantics:
            // - ResourceTransactionEvent: resolve matching pending.transaction by trace;
            //   if a buffer exists for the resource (inflight), enqueue and return;
            //   otherwise apply to the replicated storage, update modifiedAt and emit.
            // - ResourceSetContentsEvent: resolve pending.set; free any replicated
            //   state and emit.
            // - StorageDeleteEvent: resolve pending.del; free any replicated state
            //   and emit.
            // - Unknown events: warn and ignore.

            switch (key) {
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

                // Resolve matching pending transaction confirmation (if any).
                this.resolvePending(ResourceTransactionEvent.type, data.trace);

                if (this.inflight.has(selector.key)) {
                  // If this resource is currently buffering inflight transactions (during
                  // replication), enqueue and return to avoid dropping updates.
                  this.inflight.get(selector.key)!.push(data);

                  return;
                }

                const open = this.open.get(selector.key);

                // Return early if the Resource is not marked open yet.
                // This is the case when a Resource is being replicated fresh,
                // Transactions might be received before the Resource has
                // finished replicating.
                if (!open) return;

                // Apply the Transaction to the locally replicated Resource.
                // Gracefully handles the Resource not being replicated yet.
                await this.replication?.storage
                  ?.query(
                    selector as Selector<'database' | 'snapshot' | 'branch'>,
                    event.transaction,
                    { trace: data.trace },
                  )
                  .then(() => {
                    // Update the `modifiedAt` timestamp of the Resource.
                    open.metadata.modifiedAt = new Date();
                  })
                  .catch((err) => {
                    if (err instanceof ResourceNotFoundError) return;

                    throw err;
                  });

                this.logger?.info('applied received transaction', {
                  module: RemoteStorage.name,
                  resource: selector.key,
                  trace: data.trace,
                  dur: formatDuration(operation.duration),
                });

                // Broadcast the received event.
                this.events?.emit(event.type, event);

                break;
              }

              case ResourceSetContentsEvent.type: {
                const selector = new Selector(data.resource);

                const event = new ResourceSetContentsEvent({
                  id: data.id,
                  trace: data.trace,
                  resource: selector,
                });

                // Resolve matching pending set-contents confirmation (if any).
                this.resolvePending(ResourceSetContentsEvent.type, data.trace);

                // If replication is in-flight, abort it and clear any buffered
                // transactions. After freeing local state below, kick off a fresh
                // replication so the new snapshot is applied.
                const wasReplicating = this.inflight.has(selector.key);
                if (wasReplicating) this.inflight.delete(selector.key);

                // Invalidate replicated state.
                await this.free(selector, { trace: data.trace }).catch((err) =>
                  this.onError?.(
                    new UnexpectedErrorEvent({ trace: data.trace, error: err }),
                  ),
                );

                this.logger?.info(
                  'invalidated replicated resource after its contents were replaced',
                  {
                    module: RemoteStorage.name,
                    resource: selector.key,
                    trace: data.trace,
                  },
                );

                // Broadcast the received event.
                this.events?.emit(event.type, event);

                // If replication was NOT in-flight when the destructive update
                // arrived, start a fresh replication immediately. When replication
                // WAS in-flight, the ongoing get() will self-restart after fetch
                // (see get(): it checks that the inflight buffer still exists and
                // re-invokes get() if it was cleared). This avoids triggering two
                // concurrent replications of the same resource.
                if (!wasReplicating)
                  this.get(selector as Selector<'database' | 'snapshot' | 'branch'>, {
                    trace: data.trace,
                    emit: false,
                  }).catch((err) =>
                    this.onError?.(
                      new UnexpectedErrorEvent({ trace: data.trace, error: err }),
                    ),
                  );

                break;
              }

              case StorageDeleteEvent.type: {
                const selector = new Selector(data.resource);

                const event = new StorageDeleteEvent({
                  id: data.id,
                  trace: data.trace,
                  resource: selector,
                });

                // Resolve matching pending delete confirmation (if any).
                this.resolvePending(StorageDeleteEvent.type, data.trace);

                // Abort any in-flight replication by clearing its buffer to avoid
                // stale state being written after deletion.
                this.inflight.delete(selector.key);

                this.logger?.info(
                  'resource deleted remotely, purging locally replicated state',
                  {
                    module: RemoteStorage.name,
                    resource: selector.key,
                    trace: data.trace,
                  },
                );

                await this.free(selector, { trace: data.trace }).catch((err) =>
                  this.onError?.(
                    new UnexpectedErrorEvent({
                      trace: data.trace,
                      error: err,
                    }),
                  ),
                );

                // Broadcast the received event.
                this.events?.emit(event.type, event);

                break;
              }

              default:
                this.logger?.warn('received unexpected message on channel', {
                  module: RemoteStorage.name,
                  trace: trace,
                  channel: channel,
                  payload: JSON.stringify(data),
                });
            }
          });
        }

        // If replication is enabled, start the cache storage instance.
        if (this.replication)
          await this.replication.storage.start({
            driver: this.driver,
            events: new EventEmitter<EventMap>(),
            logger: this.logger,
            onError: this.onError,
            trace,
          });

        // If a WebSocketClient was configured, connect it. Otherwise, probe
        // the connection via HTTP.
        if (this.wsc) {
          await this.wsc.connect();
        } else {
          await this.api.v1.auth.verify
            .$get(
              {},
              {
                fetch: this.fetch,
                headers: {
                  'X-Trace-Id': trace,
                  ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
                },
              },
            )
            .then(parseApiResponse);
        }

        this.logger?.info('initialized replication storage', {
          module: RemoteStorage.name,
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
        reject(err as Error);

        return;
      } finally {
        this.starting = null;
      }
    });

    return this.starting;
  }

  public async stop(opts?: {
    trace?: Trace | null | undefined;
    emit?: boolean | null | undefined;
  }): Promise<this> {
    if (this.stopping) return this.stopping;

    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: StorageStopEvent.type,
      trace,
    });

    // biome-ignore lint/suspicious/noAsyncPromiseExecutor: Required.
    this.stopping = new Promise<this>(async (resolve, reject) => {
      try {
        if (this.wsc) {
          await this.wsc.disconnect();
          this.wsc = null;

          this.logger?.debug('closed websocket client', {
            module: RemoteStorage.name,
            trace: trace,
            dur: formatDuration(operation.duration),
          });
        }

        await Promise.all(
          Array.from(this.open.values()).map(({ resource }) =>
            this.free(resource, { trace, emit: false }),
          ),
        );

        if (this.replication) await this.replication.storage.stop({ trace });

        this.logger?.info('closed storage instance', {
          module: RemoteStorage.name,
          trace: trace,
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
        reject(err as Error);
        return;
      } finally {
        this.stopping = null;
      }
    });

    return this.stopping;
  }

  public async create<const S extends Selector>(
    selector: S,
    opts?: CreateResourceOptions<S>,
  ): Promise<{
    resource: InstanceFor<S>;
    metadata: MetadataFor<S>;
  }> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;
    const checkParent = opts?.checkParent ?? true;

    const operation = new Operation({
      type: StorageCreateEvent.type,
      trace,
    });

    // If the Resource has a parent, check if the parent exists.
    if (
      checkParent &&
      selector.parent &&
      !(await this.has(selector.parent, { trace, emit: false }))
    )
      throw new ResourceNotFoundError(selector.parent);

    const headers = {
      'X-Trace-Id': trace,
      ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
    };

    switch (selector.type) {
      case 'database':
      case 'snapshot':
      case 'branch': {
        const contents =
          (opts as CreateResourceOptions<Selector<'database' | 'snapshot' | 'branch'>>)
            ?.contents ?? SQLITE_FIXTURE;

        switch (true) {
          case contents instanceof ByteStream: {
            const binary = await byteStreamToBinary(contents);
            const buffer = uint8ArrayToArrayBuffer(binary);

            const form = new FormData();
            form.append('resource', selector.key);
            form.append('contents', new File([buffer], selector.id));

            // Create the Resource on the remote instance.
            const { metadata } = await this.api.v1.resources
              .$post(
                {},
                {
                  fetch: this.fetch,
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

            // Invalidate any previously replicated state.
            await this.free(selector, { trace });

            // If replication is configured, replicate the created Resource.
            if (this.replication) await this.get(selector, { trace, emit: false });

            const resource =
              selector instanceof Database
                ? (selector as Database)
                : new Database({
                    type: selector.type,
                    id: selector.id,
                    parent: selector.parent as Selector<'namespace' | 'database'>,
                    storage: this,
                  });

            // Assign the `Storage` instance to the Resource.
            resource.storage = this;

            this.logger?.info('created resource', {
              module: RemoteStorage.name,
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

            return {
              resource: resource as InstanceFor<S>,
              metadata: metadata as MetadataFor<S>,
            };
          }

          case contents instanceof Uint8Array: {
            const buffer = uint8ArrayToArrayBuffer(contents);

            const form = new FormData();
            form.append('resource', selector.key);
            form.append('contents', new File([buffer], selector.id));

            // Create the Resource on the remote instance.
            const { metadata } = await this.api.v1.resources
              .$post(
                {},
                {
                  fetch: this.fetch,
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

            // Invalidate any previously replicated state.
            await this.free(selector, { trace });

            // If replication is configured, replicate the created Resource.
            if (this.replication) await this.get(selector, { trace, emit: false });

            const resource =
              selector instanceof Database
                ? (selector as Database)
                : new Database({
                    type: selector.type,
                    id: selector.id,
                    parent: selector.parent as Selector<'namespace' | 'database'>,
                    storage: this,
                  });

            // Assign the `Storage` instance to the Resource.
            resource.storage = this;

            this.logger?.info('created resource', {
              module: RemoteStorage.name,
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

            return {
              resource: resource as InstanceFor<S>,
              metadata: metadata as MetadataFor<S>,
            };
          }

          case contents instanceof Selector: {
            const form = new FormData();
            form.append('resource', selector.key);
            form.append('contents', contents.key);

            // Create the Resource on the remote instance.
            const { metadata } = await this.api.v1.resources
              .$post(
                {},
                {
                  fetch: this.fetch,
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

            // Invalidate any previously replicated state.
            await this.free(selector, { trace });

            // If replication is configured, replicate the created Resource.
            if (this.replication) await this.get(selector, { trace, emit: false });

            const resource =
              selector instanceof Database
                ? (selector as Database)
                : new Database({
                    type: selector.type,
                    id: selector.id,
                    parent: selector.parent as Selector<'namespace' | 'database'>,
                    storage: this,
                  });

            // Assign the `Storage` instance to the Resource.
            resource.storage = this;

            this.logger?.info('created resource', {
              module: RemoteStorage.name,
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

            return {
              resource: resource as InstanceFor<S>,
              metadata: metadata as MetadataFor<S>,
            };
          }

          default:
            throw new Error(
              'Contents must be provided either as `ByteStream`, `Uint8Array` or `Selector`',
            );
        }
      }

      case 'namespace': {
        const form = new FormData();
        form.append('resource', selector.key);

        // Create the Resource on the remote instance.
        const { metadata } = await this.api.v1.resources
          .$post(
            {},
            {
              fetch: this.fetch,
              headers,
              init: {
                body: form,
              },
            },
          )
          .then(async (res) => ({
            body: await parseApiResponse(res),
            metadata: deserializeMetadata(
              JSON.parse(res.headers.get('x-metadata') ?? '{}') as SerializedMetadataFor<
                Selector<'namespace'>
              >,
            ),
          }));

        // Invalidate any previously replicated state.
        await this.free(selector, { trace });

        // If replication is configured, replicate the created Resource.
        if (this.replication) await this.get(selector, { trace, emit: false });

        const resource =
          selector instanceof Namespace
            ? (selector as Namespace)
            : new Namespace({
                id: selector.id,
                parent: selector.parent as Selector<'namespace'>,
                storage: this,
              });

        // Assign the `Storage` instance to the Resource.
        resource.storage = this;

        return {
          resource: resource as InstanceFor<S>,
          metadata: metadata as MetadataFor<S>,
        };
      }
    }
  }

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
            fetch: this.fetch,
            headers,
          },
        )
      : this.api.v1.resources.$get(
          {},
          {
            fetch: this.fetch,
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
      module: RemoteStorage.name,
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
          fetch: this.fetch,
          headers,
        },
      )
      .then((res) => parseApiResponse(res))
      .then(() => true)
      .catch(async (err) => {
        if (err instanceof ResourceNotFoundError) {
          await this.free(selector, { trace }).catch(() => {});
          return false;
        }

        await this.free(selector, { trace }).catch(() => {});
        throw err;
      });

    this.logger?.info('checked resource', {
      module: RemoteStorage.name,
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

    // Wait for any ongoing cleanup to prevent race conditions.
    if (this.cleanup) await this.cleanup;

    const open = this.open.get(selector.key);

    // If the Resource is open, validate it still exists in local storage
    // when replication is enabled.
    // TODO (@juriadams): Refactor and perhaps remove.
    if (open) {
      if (this.replication) {
        const stillExists = await this.replication.storage.has(selector, {
          trace,
          emit: false,
        });

        if (!stillExists) {
          // Resource was freed from local storage but still in open map.
          // In this case, we remove it from the open map and fetch it fresh.
          this.open.delete(selector.key);
        } else {
          return {
            resource: open.resource as InstanceFor<S>,
            metadata: open.metadata as MetadataFor<S>,
          };
        }
      } else {
        // Non-replicated resources can be returned directly.
        return {
          resource: open.resource as InstanceFor<S>,
          metadata: open.metadata as MetadataFor<S>,
        };
      }
    }

    switch (selector.type) {
      case 'database':
      case 'snapshot':
      case 'branch': {
        // If replication is configured, either resolve the Resource from the
        // local cache or pull it from the remote instance.
        if (this.replication) {
          let cached = await this.replication.storage
            .get(selector, { trace, emit: false })
            .catch((err) => {
              if (err instanceof ResourceNotFoundError) return null;

              throw err;
            });

          // If the Resource is not open but still has contents in the cache,
          // purge the stale contents from the cache and replicate the
          // Resource fresh.
          if (!open && cached) {
            await this.free(selector, { trace });
            cached = null;
          }

          // If the Resource is cached, return it.
          if (cached) {
            return {
              resource: cached.resource as InstanceFor<S>,
              metadata: cached.metadata as MetadataFor<S>,
            };
          }

          // Begin buffering inflight transactions.
          this.inflight.set(selector.key, []);

          // Join the Channel to receive transactions.
          await this.wsc?.join(selector.key);

          const headers = {
            'X-Trace-Id': trace,
            ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
          };

          try {
            const { contents, metadata } = await this.api.v1.resources[
              ':key{.*?}'
            ].contents
              .$get(
                {
                  param: {
                    key: selector.key,
                  },
                },
                {
                  fetch: this.fetch,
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

            // If replication was aborted while fetching (buffer cleared), skip
            // writing stale results and restart replication afresh.
            if (!this.inflight.has(selector.key))
              return this.get(selector, { trace, emit: false });

            // Create the Resource in the cache.
            await this.replication.storage.create(
              selector as Selector<'database' | 'snapshot' | 'branch'>,
              {
                trace,
                emit: false,
                contents,
                checkParent: false,
              },
            );

            const resource =
              selector instanceof Database
                ? (selector as Database)
                : new Database({
                    id: selector.id,
                    type: selector.type,
                    parent: selector.parent as Selector<'namespace' | 'database'> | null,
                    storage: this,
                  });

            // Add the Resource to the open map.
            this.open.set(selector.key, {
              resource: resource as Database,
              metadata,
            });

            // Drain any buffered inflight transactions.
            const buffered = this.inflight.get(selector.key) ?? [];

            for (const evt of buffered) {
              await this.replication.storage
                .query(
                  selector as Selector<'database' | 'snapshot' | 'branch'>,
                  evt.transaction,
                  { trace, emit: false },
                )
                .then(() => {
                  const meta = this.open.get(selector.key);
                  if (meta) meta.metadata.modifiedAt = new Date();
                })
                .catch((err) => {
                  if (err instanceof ResourceNotFoundError) return;
                  throw err;
                });
            }

            // Remove the buffered inflight transactions.
            this.inflight.delete(selector.key);

            this.logger?.info('replicated resource', {
              module: RemoteStorage.name,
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

            // Return the Resource.
            return {
              resource: resource as InstanceFor<S>,
              metadata: metadata as MetadataFor<S>,
            };
          } catch (err) {
            // Ensure buffer map entry is removed on failure.
            this.inflight.delete(selector.key);

            throw err;
          }
        }

        const headers = {
          'X-Trace-Id': trace,
          ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
        };

        // If replication is not configured, fetch the metadata of the Resource.
        const metadata = await this.api.v1.resources[':key{.*?}'].metadata
          .$get(
            {
              param: {
                key: selector.key,
              },
            },
            {
              fetch: this.fetch,
              headers,
            },
          )
          .then((res) => parseApiResponse<{ metadata: SerializedMetadataFor<S> }>(res))
          .then(({ metadata }) => deserializeMetadata(metadata));

        const resource =
          selector instanceof Database
            ? (selector as Database)
            : new Database({
                type: selector.type,
                id: selector.id,
                parent: selector.parent as Selector<'namespace' | 'database'> | null,
                storage: this,
              });

        // Add the Resource to the open map.
        this.open.set(selector.key, {
          resource: resource as Database,
          metadata,
        });

        this.logger?.info('retrieved resource', {
          module: RemoteStorage.name,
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

        // Return the Resource.
        return {
          resource: resource as InstanceFor<S>,
          metadata: metadata as MetadataFor<S>,
        };
      }

      case 'namespace': {
        // If replication is configured, either resolve the Resource from the
        // local cache or pull it from the remote instance.
        if (this.replication) {
          let cached = await this.replication.storage
            .get(selector, { trace, emit: false })
            .catch((err) => {
              if (err instanceof ResourceNotFoundError) return null;

              throw err;
            });

          // If the Resource is not open but still has contents in the cache,
          // purge the stale contents from the cache and replicate the
          // Resource fresh.
          if (!open && cached) {
            await this.free(selector, { trace });
            cached = null;
          }

          // If the Resource is cached, return it.
          if (cached) {
            return {
              resource: cached.resource as InstanceFor<S>,
              metadata: cached.metadata as MetadataFor<S>,
            };
          }

          // Create a new Subscription for the Resource.
          await this.wsc?.join(selector.key);

          const headers = {
            'X-Trace-Id': trace,
            ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
          };

          const metadata = await this.api.v1.resources[':key{.*?}'].metadata
            .$get(
              {
                param: {
                  key: selector.key,
                },
              },
              {
                fetch: this.fetch,
                headers,
              },
            )
            .then((res) => parseApiResponse<{ metadata: SerializedMetadataFor<S> }>(res))
            .then(({ metadata }) => deserializeMetadata(metadata));

          // Create the Resource in the cache.
          await this.replication.storage.create(selector, {
            trace,
            emit: false,
            checkParent: false,
          });

          const resource =
            selector instanceof Namespace
              ? (selector as Namespace)
              : new Namespace({
                  id: selector.id,
                  parent: selector.parent as Selector<'namespace'> | null,
                  storage: this,
                });

          // Add the Resource to the open map.
          this.open.set(selector.key, {
            resource,
            metadata,
          });

          this.logger?.info('replicated resource', {
            module: RemoteStorage.name,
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

          // Return the Resource.
          return {
            resource: resource as InstanceFor<S>,
            metadata: metadata as MetadataFor<S>,
          };
        }

        const headers = {
          'X-Trace-Id': trace,
          ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
        };

        // If replication is not configured, fetch the metadata of the Resource.
        const metadata = await this.api.v1.resources[':key{.*?}'].metadata
          .$get(
            {
              param: {
                key: selector.key,
              },
            },
            {
              fetch: this.fetch,
              headers,
            },
          )
          .then((res) => parseApiResponse<{ metadata: SerializedMetadataFor<S> }>(res))
          .then(({ metadata }) => deserializeMetadata(metadata));

        const resource =
          selector instanceof Namespace
            ? (selector as Namespace)
            : new Namespace({
                id: selector.id,
                parent: selector.parent as Selector<'namespace'> | null,
                storage: this,
              });

        // Add the Resource to the open map.
        this.open.set(selector.key, {
          resource,
          metadata,
        });

        this.logger?.info('retrieved resource', {
          module: RemoteStorage.name,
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

        // Return the Resource.
        return {
          resource: resource as InstanceFor<S>,
          metadata: metadata as MetadataFor<S>,
        };
      }
    }
  }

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

    const open = this.open.get(selector.key);

    // If the Resource its open, return its metadata.
    if (open) return open.metadata as MetadataFor<S>;

    const headers = {
      'X-Trace-Id': trace,
      ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
    };

    const metadata = await this.api.v1.resources[':key{.*?}'].metadata
      .$get(
        {
          param: {
            key: selector.key,
          },
        },
        {
          fetch: this.fetch,
          headers,
        },
      )
      .then((res) => parseApiResponse<{ metadata: SerializedMetadataFor<S> }>(res))
      .then(({ metadata }) => deserializeMetadata(metadata));

    this.logger?.info('retrieved resource metadata', {
      module: RemoteStorage.name,
      resource: selector.key,
      trace: trace,
      dur: formatDuration(operation.duration),
    });

    if (emit)
      this.events?.emit(
        ResourceGetMetadataEvent.type,
        new ResourceGetMetadataEvent({ resource: selector, trace }),
      );

    return metadata;
  }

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

    // If replication is configured and the instance is replicated, resolve the
    // contents from the local cache.
    const cached = await this.replication?.storage
      ?.getContents(selector, { trace, emit: false })
      .catch((err) => {
        if (err instanceof ResourceNotFoundError) return null;

        throw err;
      });

    if (cached) {
      // Prefer the authoritative metadata from the open map (sourced from the
      // remote instance) if present; otherwise, fall back to the cached
      // metadata from the replication storage.
      const open = this.open.get(selector.key);
      const metadata = (open?.metadata ?? cached.metadata) as DatabaseMetadata;

      this.logger?.info('retrieved resource contents from cache', {
        module: RemoteStorage.name,
        resource: selector.key,
        trace: trace,
        dur: formatDuration(operation.duration),
        size: cached.contents.length.toString(),
      });

      if (emit)
        this.events?.emit(
          ResourceGetContentsEvent.type,
          new ResourceGetContentsEvent({ resource: selector, trace }),
        );

      return {
        contents: cached.contents,
        metadata,
      };
    }

    const headers = {
      'X-Trace-Id': trace,
      ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
    };

    const { contents, metadata } = await this.api.v1.resources[':key{.*?}'].contents
      .$get(
        {
          param: {
            key: selector.key,
          },
        },
        {
          fetch: this.fetch,
          headers,
        },
      )
      .then(async (res) => {
        return {
          contents: await parseApiBinaryResponse(res),
          metadata: deserializeMetadata(
            JSON.parse(res.headers.get('x-metadata') ?? '{}') as SerializedMetadataFor<
              Selector<'database' | 'snapshot' | 'branch'>
            >,
          ),
        };
      })
      .catch(async (err) => {
        if (err instanceof ResourceNotFoundError) await this.free(selector, { trace });

        throw err;
      });

    this.logger?.info('retrieved resource contents from remote instance', {
      module: RemoteStorage.name,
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

    return {
      contents,
      metadata,
    };
  }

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

    const headers = {
      'X-Trace-Id': trace,
      ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
    };

    switch (true) {
      case contents instanceof ByteStream: {
        const open = this.open.has(selector.key);
        const binary = await byteStreamToBinary(contents);
        const buffer = uint8ArrayToArrayBuffer(binary);

        const form = new FormData();
        form.append('resource', selector.key);
        form.append('contents', new File([buffer], selector.id));

        // Invalidate any replicated contents again to ensure that the
        // Resource is fully removed.
        // TODO (@juriadams): Block on awaiting confirmation.
        await this.free(selector, { trace });

        // Forward the received contents to the remote instance.
        await this.api.v1.resources[':key{.*?}'].contents
          .$put(
            {
              param: {
                key: selector.key,
              },
            },
            {
              fetch: this.fetch,
              headers,
              init: {
                body: form,
              },
            },
          )
          .then((res) => parseApiResponse(res))
          .catch(async (err) => {
            if (err instanceof ResourceNotFoundError)
              await this.free(selector, { trace });

            throw err;
          });

        // Invalidate any replicated contents again to ensure that the
        // Resource is fully removed.
        await this.free(selector, { trace });

        // If the Resource was previously open, replicate it fresh.
        if (open) await this.get(selector, { trace, emit: false });

        this.logger?.info('updated resource contents', {
          module: RemoteStorage.name,
          resource: selector.key,
          trace: trace,
          dur: formatDuration(operation.duration),
        });

        if (emit)
          this.events?.emit(
            ResourceSetContentsEvent.type,
            new ResourceSetContentsEvent({ resource: selector, trace }),
          );

        return;
      }

      case contents instanceof Uint8Array: {
        const open = this.open.has(selector.key);
        const buffer = uint8ArrayToArrayBuffer(contents);

        const form = new FormData();
        form.append('resource', selector.key);
        form.append('contents', new File([buffer], selector.id));

        // Invalidate any replicated contents again to ensure that the
        // Resource is fully removed.
        // TODO (@juriadams): Block on awaiting confirmation.
        await this.free(selector, { trace });

        // Forward the received contents to the remote instance.
        await this.api.v1.resources[':key{.*?}'].contents
          .$put(
            {
              param: {
                key: selector.key,
              },
            },
            {
              fetch: this.fetch,
              headers,
              init: {
                body: form,
              },
            },
          )
          .then((res) => parseApiResponse(res))
          .catch(async (err) => {
            if (err instanceof ResourceNotFoundError)
              await this.free(selector, { trace });

            throw err;
          });

        // Invalidate any replicated contents again to ensure that the
        // Resource is fully removed.
        await this.free(selector, { trace });

        // If the Resource was previously open, replicate it fresh.
        if (open) await this.get(selector, { trace, emit: false });

        this.logger?.info('updated resource contents', {
          module: RemoteStorage.name,
          resource: selector.key,
          trace: trace,
          dur: formatDuration(operation.duration),
        });

        if (emit)
          this.events?.emit(
            ResourceSetContentsEvent.type,
            new ResourceSetContentsEvent({ resource: selector, trace }),
          );

        return;
      }

      case contents instanceof Selector: {
        const open = this.open.has(selector.key);
        const form = new FormData();
        form.append('resource', selector.key);
        form.append('contents', contents.key);

        // Invalidate any replicated contents.
        await this.free(selector, { trace });

        // Replace the contents on the remote instance.
        // Forward the received contents to the remote instance.
        await this.api.v1.resources[':key{.*?}'].contents
          .$put(
            {
              param: {
                key: selector.key,
              },
            },
            {
              fetch: this.fetch,
              headers,
              init: {
                body: form,
              },
            },
          )
          .then((res) => parseApiResponse(res))
          .catch(async (err) => {
            if (err instanceof ResourceNotFoundError)
              await this.free(selector, { trace });

            throw err;
          });

        // Invalidate any replicated contents again to ensure that the
        // Resource is fully removed.
        // TODO (@juriadams): Block on awaiting confirmation.
        await this.free(selector, { trace });

        // If the Resource was previously open, replicate it fresh.
        if (open) await this.get(selector, { trace, emit: false });

        this.logger?.info('updated resource contents', {
          module: RemoteStorage.name,
          resource: selector.key,
          trace: trace,
          dur: formatDuration(operation.duration),
        });

        if (emit)
          this.events?.emit(
            ResourceSetContentsEvent.type,
            new ResourceSetContentsEvent({ resource: selector, trace }),
          );

        return;
      }

      default:
        throw new Error(
          'Contents must be provided either as `ByteStream`, `Uint8Array`, or `Selector`',
        );
    }
  }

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

    // Wait for any ongoing cleanup to prevent race conditions.
    if (this.cleanup) await this.cleanup;

    let res: TransactionResult<T> | null = null;

    const headers = {
      'X-Trace-Id': trace,
      ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
    };

    const form = new FormData();
    form.append('transaction', JSON.stringify(transaction));

    const open = this.open.has(selector.key);

    if (this.replication) {
      if (open) {
        const writes = transaction.statements.some(isWrite);

        // If the Resource is open and the query is read-only, apply it to the
        // locally replicated Resource.
        if (!writes) {
          res = await this.replication.storage
            .query<T>(selector, transaction, {
              ...opts,
              emit: false,
            })
            .catch(async (err) => {
              // In the case of an overlap/race condition, when querying the
              // replicated Resource, it might not be present in the
              // replication storage. In this case, we need to replicate
              // it fresh and retry the query.
              if (err instanceof ResourceNotFoundError) {
                this.logger?.warn(
                  'resource is marked open but no longer replicated, re-replicating',
                  {
                    module: RemoteStorage.name,
                    resource: selector.key,
                    trace: trace,
                  },
                );

                // Free the stale Resource.
                await this.free(selector, { trace, emit: false });

                // Re-replicate the Resource fresh from remote.
                await this.get(selector, { trace, emit: false });

                // Retry the query on the newly replicated Resource.
                return this.replication!.storage.query<T>(selector, transaction, {
                  ...opts,
                  emit: false,
                });
              }

              throw err;
            });

          if (emit)
            this.events?.emit(
              ResourceTransactionEvent.type,
              new ResourceTransactionEvent({
                resource: selector,
                transaction,
                trace,
              }),
            );
        }

        if (!res) {
          // Register the pending transaction confirmation before sending
          // the HTTP request.
          const { confirmation } = this.registerPending(
            ResourceTransactionEvent.type,
            trace,
            () =>
              this.free(selector, opts).catch((err) =>
                this.onError?.(new UnexpectedErrorEvent({ trace, error: err })),
              ),
          );

          const remote = this.api.v1.resources[':key{.*?}'].transactions
            .$post(
              {
                param: {
                  key: selector.key,
                },
              },
              {
                fetch: this.fetch,
                headers,
                init: {
                  body: form,
                },
              },
            )
            .then((res) => parseApiResponse<{ results: TransactionResult<T> }>(res))
            .then(({ results }) => results)
            .catch(async (err) => {
              if (err instanceof ResourceNotFoundError)
                await this.free(selector, { trace });

              // Reject the pending confirmation on HTTP error
              this.rejectPending(
                ResourceTransactionEvent.type,
                trace,
                err instanceof Error ? err : new Error(String(err)),
              );
              throw err;
            });

          res = await Promise.all([remote, confirmation]).then(([results]) => results);
        }
      } else {
        res = await this.api.v1.resources[':key{.*?}'].transactions
          .$post(
            {
              param: {
                key: selector.key,
              },
            },
            {
              fetch: this.fetch,
              headers,
              init: {
                body: form,
              },
            },
          )
          .then((res) => parseApiResponse<{ results: TransactionResult<T> }>(res))
          .then(({ results }) => results)
          .catch(async (err) => {
            if (err instanceof ResourceNotFoundError)
              await this.free(selector, { trace });

            throw err;
          });

        // Since replication is enabled but the Resource has not been replicated
        // yet, initialize replication in the background to serve future
        // requests from a local replica.
        this.get(selector, { trace, emit: false }).catch((err) =>
          this.onError?.(new UnexpectedErrorEvent({ trace, error: err })),
        );

        if (emit)
          this.events?.emit(
            ResourceTransactionEvent.type,
            new ResourceTransactionEvent({
              resource: selector,
              transaction,
              trace,
            }),
          );
      }
    } else {
      res = await this.api.v1.resources[':key{.*?}'].transactions
        .$post(
          {
            param: {
              key: selector.key,
            },
          },
          {
            fetch: this.fetch,
            headers,
            init: {
              body: form,
            },
          },
        )
        .then((res) => parseApiResponse<{ results: TransactionResult<T> }>(res))
        .then(({ results }) => results)
        .catch(async (err) => {
          if (err instanceof ResourceNotFoundError) await this.free(selector, { trace });

          throw err;
        });

      if (emit)
        this.events?.emit(
          ResourceTransactionEvent.type,
          new ResourceTransactionEvent({
            resource: selector,
            transaction,
            trace,
          }),
        );
    }

    return res as TransactionResult<T>;
  }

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

    // Remove the Resource from the open map.
    this.open.delete(selector.key);

    // If replication is configured, delete any replicated state.
    // Also clear any in-flight buffers for this resource to prevent stale
    // replication from completing after a destructive event or explicit free.
    this.inflight.delete(selector.key);

    if (this.replication)
      await this.replication.storage
        .delete(selector, { trace, emit: false })
        .catch((err) => {
          if (err instanceof ResourceNotFoundError) return;

          throw err;
        });

    // If a Subscription is open for the Resource, close it.
    if (this.wsc?.channels.has(selector.key)) await this.wsc.leave(selector.key);

    // Remove the Resource from the open map one more time to ensure that the
    // Resource is fully removed.
    this.open.delete(selector.key);

    this.logger?.info('freed resource', {
      module: RemoteStorage.name,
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
  }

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

    const headers = {
      'X-Trace-Id': trace,
      ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
    };

    // Invalidate the Resource locally.
    await this.free(selector, { trace, emit: false });

    // Delete the Resource on the remote instance.
    await this.api.v1.resources[':key{.*?}']
      .$delete(
        {
          param: {
            key: selector.key,
          },
        },
        {
          fetch: this.fetch,
          headers,
        },
      )
      .then((res) => parseApiResponse(res))
      .catch(async (err) => {
        if (err instanceof ResourceNotFoundError)
          await this.free(selector, { trace }).catch((err) => {
            this.onError?.(new UnexpectedErrorEvent({ trace, error: err }));
          });

        throw err;
      });

    // Invalidate the Resource locally again to ensure that the
    // Resource is fully removed.
    await this.free(selector, { trace, emit: false });

    this.logger?.info('deleted resource', {
      module: RemoteStorage.name,
      resource: selector.key,
      trace: trace,
      dur: formatDuration(operation.duration),
    });

    if (emit)
      this.events?.emit(
        StorageDeleteEvent.type,
        new StorageDeleteEvent({ resource: selector, trace }),
      );
  }
}
