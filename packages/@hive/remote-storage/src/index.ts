import { client } from '@hive/api';
import { parseApiBinaryResponse, parseApiResponse } from '@hive/api/response';
import { Database, type DatabaseMetadata } from '@hive/sdk/database';
import { ResourceNotFoundError } from '@hive/sdk/errors';
import {
  type EventEmitter,
  type EventMap,
  ResourceGetContentsEvent,
  ResourceGetMetadataEvent,
  ResourceSetContentsEvent,
  ResourceTransactionEvent,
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
import type {
  RowObject,
  RowValues,
  Transaction,
  TransactionResult,
} from '@hive/sdk/transaction';
import { ByteStream, byteStreamToBinary, uint8ArrayToArrayBuffer } from '@hive/streams';
import { WebSocketClient } from '@juriadams/sockets';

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

  constructor(config: RemoteStorageConfig) {
    super();

    this.remote = config.remote;
    this.token = config.token ?? null;
    this.transport = config.transport ?? 'http';

    this.api = client(this.remote);
  }

  public async start(
    opts: Omit<StorageStartOptions, 'logger' | 'onError'> & {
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

    this.events = opts.events ?? null;
    this.logger = opts.logger ?? null;
    this.onError = opts.onError ?? null;

    // biome-ignore lint/suspicious/noAsyncPromiseExecutor: Required.
    this.starting = new Promise<this>(async (resolve, reject) => {
      try {
        // If the transport is set to 'ws', create a new WebSocketClient.
        // Otherwise, probe the connection via HTTP.
        if (this.transport === 'ws') {
          if (!this.wsc)
            this.wsc = new WebSocketClient<Protocol>({
              url: `${this.remote}/v1/stream`,
              onError: ({ error }) =>
                this.onError?.(new UnexpectedErrorEvent({ trace, error })),
            });

          await this.wsc.connect({
            timeout: 5_000,
            data: {
              token: this.token,
            },
          });
        } else {
          await this.api.v1.auth.verify
            .$get(
              {},
              {
                headers: {
                  'X-Trace-Id': trace,
                  ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
                },
              },
            )
            .then(parseApiResponse);
        }

        this.logger?.info('initialized remote storage', {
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

          this.logger?.debug('closed websocket client', {
            module: RemoteStorage.name,
            trace: trace,
            dur: formatDuration(operation.duration),
          });
        }

        // If a WebSocketClient is open, close all currently open Connections.
        if (this.wsc)
          await Promise.all(
            Array.from(this.wsc.channels.keys()).map((key) =>
              this.wsc?.leave(key).catch(() => {
                // Ignore errors from closing Connections.
              }),
            ),
          );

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

    const operation = new Operation({
      type: StorageCreateEvent.type,
      trace,
    });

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
          headers,
        },
      )
      .then((res) => parseApiResponse(res))
      .then(() => true)
      .catch((error) => {
        if (error instanceof ResourceNotFoundError) return false;
        throw error;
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

    // Fetch the metadata of the Resource.
    // Throws a `ResourceNotFoundError` if the Resource does not exist.
    const metadata = await this.getMetadata(selector, { trace, emit: false });

    switch (selector.type) {
      case 'database':
      case 'snapshot':
      case 'branch': {
        const resource =
          selector instanceof Database
            ? (selector as Database)
            : new Database({
                type: selector.type,
                id: selector.id,
                parent: selector.parent as Selector<'namespace' | 'database'> | null,
                storage: this,
              });

        // Assign the `Storage` instance to the Resource.
        resource.storage = this;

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
        const resource =
          selector instanceof Namespace
            ? (selector as Namespace)
            : new Namespace({
                id: selector.id,
                parent: selector.parent as Selector<'namespace'> | null,
                storage: this,
              });

        // Assign the `Storage` instance to the Resource.
        resource.storage = this;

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
        const binary = await byteStreamToBinary(contents);
        const buffer = uint8ArrayToArrayBuffer(binary);

        const form = new FormData();
        form.append('resource', selector.key);
        form.append('contents', new File([buffer], selector.id));

        // Forward the received contents to the remote instance.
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
        const buffer = uint8ArrayToArrayBuffer(contents);

        const form = new FormData();
        form.append('resource', selector.key);
        form.append('contents', new File([buffer], selector.id));

        // Forward the received contents to the remote instance.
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
        const form = new FormData();
        form.append('resource', selector.key);
        form.append('contents', contents.key);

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
              headers,
              init: {
                body: form,
              },
            },
          )
          .then((res) => parseApiResponse(res));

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

    const headers = {
      'X-Trace-Id': trace,
      ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
    };

    const form = new FormData();
    form.append('transaction', JSON.stringify(transaction));

    const res = this.wsc
      ? await this.wsc
          .request({
            key: ResourceTransactionEvent.type,
            timeout: 10_000,
            data: {
              resource: selector.key,
              transaction,
              trace,
            },
          })
          .then(({ results }) => results as TransactionResult<T>)
          .catch(async (err) => {
            // TODO (@juriadams): This is kinda hacky and might hide other errors.
            if (err.name === 'ResourceNotFoundError')
              throw new ResourceNotFoundError(selector);

            throw err;
          })
      : await this.api.v1.resources[':key{.*?}'].transactions
          .$post(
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
          .then((res) => parseApiResponse<{ results: TransactionResult<T> }>(res))
          .then(({ results }) => results);

    if (emit)
      this.events?.emit(
        ResourceTransactionEvent.type,
        new ResourceTransactionEvent({
          resource: selector,
          transaction,
          trace,
        }),
      );

    return res;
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

    // If a Subscription is open for the Resource, close it.
    if (this.wsc?.channels.has(selector.key)) await this.wsc.leave(selector.key);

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
