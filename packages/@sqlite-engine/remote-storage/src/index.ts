import { apiClient, convertBinaryResponse, convertResponse } from '@sqlite-engine/api';
import {
  type Credentials,
  Database,
  type DatabaseMetadata,
  ErrorEvent,
  type EventEmitter,
  type EventMap,
  type InstanceFor,
  isWrite,
  type Logger,
  type MetadataFor,
  Namespace,
  type NamespaceMetadata,
  NetworkError,
  Operation,
  type Query,
  ResourceGetContentsEvent,
  ResourceGetMetadataEvent,
  ResourceGetSizeEvent,
  ResourceNotFoundError,
  ResourceQueryEvent,
  ResourceSetContentsEvent,
  ResourceSetMetadataEvent,
  type ReturnedMetadataFor,
  type Row,
  Selector,
  type SerializedResourceQueryEvent,
  type SerializedResourceSetContentsEvent,
  type SerializedResourceSetMetadataEvent,
  type SerializedStorageDeleteEvent,
  SQLITE_FIXTURE,
  type StatementResult,
  Storage,
  StorageCreateEvent,
  StorageDeleteEvent,
  StorageFreeEvent,
  StorageGetEvent,
  StorageHasEvent,
  StorageListEvent,
  StorageStartEvent,
  StorageStopEvent,
  serializeError,
  type Trace,
} from '@sqlite-engine/sdk';
import { formatDuration } from '@sqlite-engine/sdk/format';
import { WebSocketClient } from '@sqlite-engine/sockets';
import { ByteStream, byteStreamToBinary, splitStream } from '@sqlite-engine/streams';

export type AuthConfig = {
  /**
   * Credentials to use for authentication.
   */
  credentials: Credentials;
};

export type RemoteConfig = {
  /**
   * Host address of the remote `Engine` instance.
   */
  host: string;

  /**
   * Authentication configuration.
   *
   * @default null
   */
  auth?: AuthConfig | null | undefined;
};

export type RemoteStorageConfig = {
  /**
   * Remote `Engine` instance connection details.
   */
  remote: RemoteConfig;

  /**
   * Storage implementation to use for replicating Resource contents locally.
   *
   * When passed, the contents of the Resource will be replicated locally and
   * updated as they are updated on the remote `Engine` instance. Read-only
   * queries will be processed by the local replica.
   *
   * When not passed, queries will be run against the remote `Engine` instance
   * and always incur network latency.
   *
   *
   *
   * @example
   * ```ts
   * // Replicate databases in-memory.
   * new RemoteStorage({
   *   remote: { ... },
   *   cache: ({ logger }) => new MemoryStorage({
   *     logger,
   *     driver: new BunDriver(),
   *   }),
   * });
   * ```
   *
   *
   * @example
   * ```ts
   * // Replicate databases on disk.
   * new RemoteStorage({
   *   remote: { ... },
   *   cache: ({ logger }) => new DiskStorage({
   *     logger,
   *     driver: new BunDriver(),
   *     dir: '.cache',
   *   }),
   * });
   * ```
   *
   *  @default null
   */
  cache?: Storage | ((props: { logger: Logger | null }) => Storage) | null | undefined;

  /**
   * `Logger` instance to use for logging.
   *
   * @default null
   */
  logger?: Logger | null | undefined;

  /**
   * `EventEmitter` instance to forward received events to.
   *
   * @default null
   */
  events?: EventEmitter<EventMap> | null | undefined;

  /**
   * Error handler to invoke when an error occurs inside of a background
   * synchronization operation.
   *
   * @default null
   */
  onError?: ((event: ErrorEvent) => void) | null | undefined;
};

export class RemoteStorage extends Storage {
  public static readonly name = 'remote-storage';

  /**
   * Remote `Engine` instance connection details.
   */
  private readonly remote: RemoteConfig;

  /**
   * Storage implementation to use for replicating Resource contents locally.
   */
  public readonly cache: Storage | null = null;

  /**
   * `Logger` instance to use for logging.
   */
  private readonly logger: Logger | null = null;

  /**
   * `EventEmitter` instance to forward received events to.
   */
  private readonly events: EventEmitter<EventMap> | null = null;

  /**
   * Error handler to invoke when an error occurs inside of a background
   * synchronization operation.
   */
  private readonly onError: ((event: ErrorEvent) => void) | null;

  /**
   * Map keeping track of all operations awaiting confirmation from the
   * remote `Engine` instance.
   *
   * Each registered operation must include a cleanup Timer that will reject
   * the operation after a timeout has been reached. This prevents memory
   * from growing unchecked when a large number of operations are pending.
   */
  private readonly pending = new Map<
    string,
    {
      resolve: () => void;
      reject: (error: Error) => void;
    }
  >();

  /**
   * `ApiClient` instance to use for interacting with the remote `Engine`
   * instance through its REST API.
   */
  private readonly api: ReturnType<typeof apiClient>;

  /**
   * `WebSocketClient` instance to use for streaming updates from the
   * remote `Engine` instance via WebSockets.
   */
  private readonly ws: WebSocketClient<
    never,
    | SerializedStorageDeleteEvent
    | SerializedResourceQueryEvent
    | SerializedResourceSetContentsEvent
    | SerializedResourceSetMetadataEvent
  > | null = null;

  /**
   * If starting, a Reference to the Promise resolving to the `RemoteStorage`
   * instance once it has been started.
   */
  private starting: Promise<this> | null = null;

  /**
   * If stopping, a Reference to the Promise resolving to the `RemoteStorage`
   * instance once it has been stopped.
   */
  private stopping: Promise<this> | null = null;

  constructor(config: RemoteStorageConfig) {
    super();

    this.remote = config.remote;
    this.logger = config.logger ?? null;
    this.events = config.events ?? null;
    this.onError = config.onError ?? null;

    this.api = apiClient(this.remote.host);

    this.cache = config.cache
      ? typeof config.cache === 'function'
        ? config.cache({ logger: this.logger })
        : config.cache
      : null;

    // If a cache is configured, prepare for replication.
    if (this.cache) {
      this.ws = new WebSocketClient<
        never,
        | SerializedStorageDeleteEvent
        | SerializedResourceQueryEvent
        | SerializedResourceSetContentsEvent
        | SerializedResourceSetMetadataEvent
      >({
        logger: this.logger,
        url: `${this.remote.host}/ws`,
        credentials: this.remote.auth?.credentials ?? null,
      });

      this.ws.on('close', () => this.handleClose());

      this.ws.on('message', (channel, payload) => this.handleMessage(channel, payload));
    }
  }

  /**
   * Handles the closing of the connection to the remote `Engine` instance.
   */
  private handleClose() {
    const trace = crypto.randomUUID();
    const operation = new Operation({ trace });

    this.logger?.warn(`[${RemoteStorage.name}] connection to remote lost`, {
      labels: {
        component_name: RemoteStorage.name,
      },
      metadata: {
        operation_id: operation.id,
        operation_type: operation.type,
      },
    });
  }

  /**
   * Handles incoming messages from the remote `Engine` instance.
   *
   * @param channel Channel the message was received on.
   * @param payload Payload of the message.
   */
  private async handleMessage(
    channel: string | null,
    payload:
      | SerializedStorageDeleteEvent
      | SerializedResourceQueryEvent
      | SerializedResourceSetContentsEvent
      | SerializedResourceSetMetadataEvent,
  ) {
    const trace = payload.trace ?? crypto.randomUUID();

    switch (payload.type) {
      case StorageDeleteEvent.type: {
        const selector = new Selector(payload.resource);

        const event = new StorageDeleteEvent({
          id: payload.id,
          trace,
          resource: selector,
        });

        this.logger?.info(
          `[${RemoteStorage.name}] ${selector.name} was deleted, purging locally replicated state`,
          {
            labels: {
              component_name: RemoteStorage.name,
              resource_key: selector.key,
            },
            metadata: {
              trace_id: trace,
            },
          },
        );

        await this.free(selector, { trace }).catch((err) => {
          const error = err instanceof Error ? err : new Error(String(err));

          this.logger?.error(
            `[${RemoteStorage.name}] error freeing ${selector.name}: ${error.message}`,
            {
              labels: {
                component_name: RemoteStorage.name,
                resource_key: selector.key,
              },
              metadata: {
                trace_id: trace,
                error: JSON.stringify(serializeError(error)),
              },
            },
          );

          this.onError?.(
            new ErrorEvent({
              trace,
              error,
            }),
          );
        });

        // Propagate the event through the configured `EventEmitter` instance.
        this.events?.emit(event.type, event);

        break;
      }

      case ResourceQueryEvent.type: {
        const selector = new Selector(payload.resource);

        const event = new ResourceQueryEvent({
          id: payload.id,
          trace,
          resource: selector,
          query: payload.query,
        });

        // Check if a pending Operation is awaiting the received confirmation.
        const pending = event.trace ? (this.pending.get(event.trace) ?? null) : null;
        if (pending) pending.resolve();

        // Return if the Resource is not replicated.
        if (!(this.cache && (await this.cache.has(selector, { trace, emit: false }))))
          return;

        // Apply the query to the locally replicated Resource.
        await this.cache
          .query(selector as Selector<'database' | 'snapshot' | 'branch'>, event.query, {
            trace,
          })
          .catch((err) => {
            const error = err instanceof Error ? err : new Error(String(err));

            this.logger?.error(
              `[${RemoteStorage.name}] error applying query to ${selector.name}: ${error.message}`,
              {
                labels: {
                  component_name: RemoteStorage.name,
                  resource_key: selector.key,
                },
                metadata: {
                  trace_id: trace,
                  error: JSON.stringify(serializeError(error)),
                },
              },
            );

            this.onError?.(
              new ErrorEvent({
                trace,
                error,
              }),
            );
          });

        this.events?.emit(event.type, event);

        break;
      }

      case ResourceSetContentsEvent.type: {
        const selector = new Selector(payload.resource);

        const event = new ResourceSetContentsEvent({
          id: payload.id,
          trace,
          resource: selector,
        });

        // Return if the Resource is not replicated.
        if (!(await this.cache?.has(selector, { trace }))) return;

        this.logger?.info(
          `[${RemoteStorage.name}] contents of ${selector.name} updated, purging locally replicated state`,
          {
            labels: {
              component_name: RemoteStorage.name,
              resource_key: selector.key,
            },
            metadata: {
              trace_id: trace,
            },
          },
        );

        await this.cache!.delete(selector, { trace }).catch((err) => {
          const error = err instanceof Error ? err : new Error(String(err));

          this.logger?.error(
            `[${RemoteStorage.name}] error purging locally replicated state of ${selector.name}: ${error.message}`,
            {
              labels: {
                component_name: RemoteStorage.name,
                resource_key: selector.key,
              },
              metadata: {
                trace_id: trace,
                error: JSON.stringify(serializeError(error)),
              },
            },
          );

          this.onError?.(
            new ErrorEvent({
              trace,
              error,
            }),
          );
        });

        this.logger?.info(
          `[${RemoteStorage.name}] purged replicated state of ${selector.name}`,
          {
            labels: {
              component_name: RemoteStorage.name,
              resource_key: selector.key,
            },
            metadata: {
              trace_id: trace,
            },
          },
        );

        // Propagate the event through the configured `EventEmitter` instance.
        this.events?.emit(event.type, event);

        break;
      }

      case ResourceSetMetadataEvent.type: {
        const selector = new Selector(payload.resource);

        // If replicated, update the cached metadata.
        if (this.cache?.has(selector, { trace }))
          await this.cache.setMetadata(selector, payload.metadata, {
            trace,
            emit: false,
          });

        const event = new ResourceSetMetadataEvent({
          id: payload.id,
          trace,
          resource: selector,
          metadata: payload.metadata,
        });

        // Propagate the event through the configured `EventEmitter` instance.
        this.events?.emit(event.type, event);

        break;
      }

      default:
        this.logger?.warn(
          `[${RemoteStorage.name}] received unexpected message on channel \`${channel}\``,
          {
            labels: {
              component_name: RemoteStorage.name,
            },
            metadata: {
              trace_id: trace,
              channel_name: channel,
              payload_contents: JSON.stringify(payload),
            },
          },
        );
    }
  }

  public async start(opts?: {
    trace?: Trace | null | undefined;
    emit?: boolean | null | undefined;
  }): Promise<this> {
    if (this.starting) return this.starting;

    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: StorageStartEvent.type,
      trace,
    });

    // biome-ignore lint/suspicious/noAsyncPromiseExecutor: Required.
    this.starting = new Promise<this>(async (resolve, reject) => {
      // If a cache is configured, start it.
      if (this.cache) await this.cache.start({ trace }).catch(reject);

      // If a `WebSocketClient` is configured, connect it.
      if (this.ws) {
        await this.ws
          .connect()
          .then(() => {
            this.logger?.info(
              `[${RemoteStorage.name}] [${formatDuration(operation.duration)}] connected websocket client`,
              {
                labels: {
                  component_name: RemoteStorage.name,
                },
                metadata: {
                  trace_id: trace,
                },
              },
            );
          })
          .catch(reject);
      } else {
        const headers = {
          'X-Trace-Id': trace,
          ...(this.remote.auth
            ? {
                Authorization: `Bearer ${await this.remote.auth.credentials.serialize()}`,
              }
            : {}),
        };

        await this.api.index
          .$get(
            {},
            {
              headers,
            },
          )
          .then((res) => convertResponse(res));
      }

      if (emit)
        this.events?.emit(
          StorageStartEvent.type,
          new StorageStartEvent({
            trace,
          }),
        );

      resolve(this);
    }).finally(() => {
      this.starting = null;

      return this;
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
      // If a `WebSocketClient` is configured, disconnect it.
      if (this.ws)
        await this.ws
          .close()
          .then(() => {
            this.logger?.info(
              `[${RemoteStorage.name}] [${formatDuration(operation.duration)}] closed websocket client`,
              {
                labels: {
                  component_name: RemoteStorage.name,
                },
                metadata: {
                  trace_id: trace,
                },
              },
            );
          })
          .catch(reject);

      // If a cache is configured, stop it.
      if (this.cache) await this.cache.stop({ trace }).catch(reject);

      if (emit)
        this.events?.emit(
          StorageStopEvent.type,
          new StorageStopEvent({
            trace,
          }),
        );

      resolve(this);
    }).finally(() => {
      this.stopping = null;

      return this;
    });

    return this.stopping;
  }

  public async create<const S extends Selector>(
    selector: S,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
      checkParent?: boolean | null | undefined;
    } & (S['type'] extends 'namespace'
      ? {
          metadata?: NamespaceMetadata | null | undefined;
        }
      : {
          metadata?: Omit<DatabaseMetadata, 'size'> | null | undefined;
          contents?:
            | ByteStream
            | Uint8Array
            | Selector<'database' | 'snapshot' | 'branch'>
            | null
            | undefined;
        }),
  ): Promise<InstanceFor<S>> {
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
      ...(this.remote.auth
        ? { Authorization: `Bearer ${await this.remote.auth.credentials.serialize()}` }
        : {}),
    };

    if (selector.type === 'namespace') {
      const metadata =
        (
          opts as {
            metadata?: NamespaceMetadata | null | undefined;
          }
        )?.metadata ?? null;

      const form = new FormData();
      form.append('resource', selector.key);
      form.append('metadata', JSON.stringify(metadata ?? {}));

      // Create the Resource on the remote instance.
      await this.api.resources
        .$put(
          {},
          {
            headers,
            init: {
              body: form,
            },
          },
        )
        .then((res) => convertResponse(res));

      // If configured, add the Resource to the local cache.
      if (this.cache)
        await this.cache.create(selector, {
          trace,
          emit: false,
          checkParent: false,
        });
    } else {
      const metadata =
        (
          opts as {
            metadata?: NamespaceMetadata | null | undefined;
          }
        )?.metadata ?? null;

      const contents =
        (
          opts as {
            contents?:
              | ByteStream
              | Uint8Array
              | Selector<'database' | 'branch' | 'snapshot'>
              | null
              | undefined;
          }
        )?.contents ?? SQLITE_FIXTURE;

      switch (true) {
        case contents instanceof ByteStream: {
          const binary = await byteStreamToBinary(contents);

          const form = new FormData();
          form.append('resource', selector.key);
          form.append('contents', new File([binary], selector.id));
          if (metadata) form.append('metadata', JSON.stringify(metadata));

          // Create the Resource on the remote instance.
          await this.api.resources
            .$put(
              {},
              {
                headers,
                init: {
                  body: form,
                },
              },
            )
            .then((res) => convertResponse(res));

          break;
        }

        case contents instanceof Uint8Array: {
          const form = new FormData();
          form.append('resource', selector.key);
          form.append('contents', new File([contents], selector.id));
          if (metadata) form.append('metadata', JSON.stringify(metadata));

          // Create the Resource on the remote instance.
          await this.api.resources
            .$put(
              {},
              {
                headers,
                init: {
                  body: form,
                },
              },
            )
            .then((res) => convertResponse(res));

          break;
        }

        case contents instanceof Selector: {
          const form = new FormData();
          form.append('resource', selector.key);
          form.append('contents', contents.key);
          if (metadata) form.append('metadata', JSON.stringify(metadata));

          // Create the Resource on the remote instance.
          await this.api.resources
            .$put(
              {},
              {
                headers,
                init: {
                  body: form,
                },
              },
            )
            .then((res) => convertResponse(res));

          break;
        }

        default:
          throw new Error(
            'Contents must be provided either as `ByteStream`, `Uint8Array` or `Selector`',
          );
      }
    }

    // If a cache is configured, replicate the created Resource.
    if (this.cache) await this.get(selector, { trace, emit: false });

    const res =
      selector instanceof Namespace
        ? selector
        : selector.type === 'namespace'
          ? new Namespace({
              id: selector.id,
              parent: selector.parent as Selector<'namespace'>,
              storage: this,
            })
          : selector instanceof Database
            ? selector
            : new Database({
                type: selector.type,
                id: selector.id,
                parent: selector.parent as Selector<'namespace' | 'database'>,
                storage: this,
              });

    this.logger?.info(
      `[${RemoteStorage.name}] [${formatDuration(operation.duration)}] created ${selector.name}`,
      {
        labels: {
          component_name: RemoteStorage.name,
          resource_key: selector.key,
        },
        metadata: {
          trace_id: trace,
        },
      },
    );

    if (emit)
      this.events?.emit(
        StorageCreateEvent.type,
        new StorageCreateEvent({
          resource: selector,
          trace,
        }),
      );

    return res as InstanceFor<S>;
  }

  public async list(opts?: {
    parent?: Selector<'namespace' | 'database'> | null | undefined;
    trace?: Trace | null | undefined;
    emit?: boolean | null | undefined;
  }): Promise<Array<Selector>> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: StorageListEvent.type,
      trace,
    });

    const parent = opts?.parent;

    const headers = {
      'X-Trace-Id': trace,
      ...(this.remote.auth
        ? { Authorization: `Bearer ${await this.remote.auth.credentials.serialize()}` }
        : {}),
    };

    const res = await (parent
      ? this.api.resources[':key{.*?}'].resources.$get(
          {
            param: {
              key: parent.key,
            },
          },
          { headers },
        )
      : this.api.resources.$get({}, { headers })
    )
      .then((res) => convertResponse<{ resources: Array<Selector['key']> }>(res))
      .then(({ resources }) => resources.map((resource) => new Selector(resource)));

    this.logger?.info(
      `[${RemoteStorage.name}] [${formatDuration(operation.duration)}] listed ${res.length} resources`,
      {
        labels: {
          component_name: RemoteStorage.name,
        },
        metadata: {
          trace_id: trace,
        },
      },
    );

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
      ...(this.remote.auth
        ? { Authorization: `Bearer ${await this.remote.auth.credentials.serialize()}` }
        : {}),
    };

    const exists = await this.api.resources[':key{.*?}']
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
      .then((res) => convertResponse(res))
      .then(() => true)
      .catch((err) => {
        if (err instanceof ResourceNotFoundError) return false;
        throw err;
      });

    this.logger?.info(
      `[${RemoteStorage.name}] [${formatDuration(operation.duration)}] checked if ${selector.name} exists: ${exists}`,
      {
        labels: {
          component_name: RemoteStorage.name,
          resource_key: selector.key,
        },
        metadata: {
          trace_id: trace,
        },
      },
    );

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
  ): Promise<InstanceFor<S>> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: StorageGetEvent.type,
      trace,
    });

    if (this.cache) {
      // If not already joined, join the replication Channel for the Resource.
      if (!this.ws?.channels.has(selector.key)) await this.ws?.join(selector.key);

      // TODO (@juriadams): Buffer received updates in-memory and apply them on
      // the Database instance once it has been replicated.

      // Check if the Resource is already cached and if it is, check if it has
      // become stale.
      if (await this.cache.has(selector, { trace, emit: false })) {
        // TODO (@juriadams): Only pull fresh if the locally replicated Resource
        // is stale.
        await this.cache.delete(selector, { trace, emit: false });

        if (selector.type === 'namespace') {
          const metadata = await this.getMetadata(selector, { trace, emit: false });

          await this.cache.create(selector, {
            trace,
            emit: false,
            metadata,
            checkParent: false,
          });
        } else {
          const [contents, metadata] = await Promise.all([
            this.getContents(selector as Selector<'database' | 'snapshot' | 'branch'>, {
              trace,
              emit: false,
            }),
            this.getMetadata(selector, { trace, emit: false }),
          ]);

          await this.cache.create(selector, {
            trace,
            emit: false,
            contents,
            metadata,
            checkParent: false,
          });
        }
      } else {
        if (selector.type === 'namespace') {
          const metadata = await this.getMetadata(selector, { trace, emit: false });

          await this.cache.create(selector, {
            trace,
            emit: false,
            metadata,
            checkParent: false,
          });
        } else {
          const [contents, metadata] = await Promise.all([
            this.getContents(selector as Selector<'database' | 'snapshot' | 'branch'>, {
              trace,
              emit: false,
            }),
            this.getMetadata(selector, { trace, emit: false }),
          ]);

          await this.cache.create(selector, {
            trace,
            emit: false,
            contents,
            metadata,
            checkParent: false,
          });
        }
      }
    } else {
      // Check if the Resource exists on the remote instance.
      if (!(await this.has(selector, { trace, emit: false })))
        throw new ResourceNotFoundError(selector);
    }

    const res =
      selector instanceof Namespace
        ? selector
        : selector.type === 'namespace'
          ? new Namespace({
              id: selector.id,
              parent: selector.parent as Selector<'namespace'>,
              storage: this,
            })
          : selector instanceof Database
            ? selector
            : new Database({
                type: selector.type,
                id: selector.id,
                parent: selector.parent as Selector<'namespace' | 'database'>,
                storage: this,
              });

    this.logger?.info(
      `[${RemoteStorage.name}] [${formatDuration(operation.duration)}] retrieved ${selector.name}`,
      {
        labels: {
          component_name: RemoteStorage.name,
          resource_key: selector.key,
        },
        metadata: {
          trace_id: trace,
        },
      },
    );

    if (emit)
      this.events?.emit(
        StorageGetEvent.type,
        new StorageGetEvent({
          resource: selector,
        }),
      );

    return res as InstanceFor<S>;
  }

  public async getMetadata<const S extends Selector>(
    selector: S,
    opts?: { trace?: Trace | null | undefined; emit?: boolean | null | undefined },
  ): Promise<ReturnedMetadataFor<S>> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: ResourceGetMetadataEvent.type,
      trace,
    });

    let metadata: ReturnedMetadataFor<S>;

    if (this.cache && (await this.cache.has(selector, { trace, emit: false }))) {
      metadata = await this.cache!.getMetadata(selector, { trace, emit: false });
    } else {
      const _headers = {
        'X-Trace-Id': trace,
        ...(this.remote.auth
          ? { Authorization: `Bearer ${await this.remote.auth.credentials.serialize()}` }
          : {}),
      };

      metadata = await this.api.resources[':key{.*?}'].metadata
        .$get(
          {
            param: {
              key: selector.key,
            },
          },
          {
            headers: _headers,
          },
        )
        .then((res) =>
          convertResponse<{
            metadata: ReturnedMetadataFor<S>;
          }>(res),
        )
        .then(({ metadata }) => metadata);
    }

    this.logger?.info(
      `[${RemoteStorage.name}] [${formatDuration(operation.duration)}] retrieved metadata of ${selector.name}`,
      {
        labels: {
          component_name: RemoteStorage.name,
          resource_key: selector.key,
        },
        metadata: {
          trace_id: trace,
        },
      },
    );

    if (emit)
      this.events?.emit(
        ResourceGetMetadataEvent.type,
        new ResourceGetMetadataEvent({ resource: selector, trace }),
      );

    return metadata;
  }

  public async setMetadata<const S extends Selector>(
    selector: S,
    metadata: MetadataFor<S>,
    opts?: { trace?: Trace | null | undefined; emit?: boolean | null | undefined },
  ): Promise<ReturnedMetadataFor<S>> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: ResourceSetMetadataEvent.type,
      trace,
    });

    const headers = {
      'X-Trace-Id': trace,
      ...(this.remote.auth
        ? { Authorization: `Bearer ${await this.remote.auth.credentials.serialize()}` }
        : {}),
    };

    const updated =
      selector.type === 'namespace' ? metadata : { ...metadata, size: undefined };

    const form = new FormData();
    form.append('metadata', JSON.stringify(updated));

    // Update the metadata on the remote instance.
    await this.api.resources[':key{.*?}'].metadata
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
      .then((res) => convertResponse(res));

    // If replicated, the metadata will be updated once the `StorageSetMetadataEvent`
    // is received from the remote instance.

    const res =
      selector.type === 'namespace'
        ? updated
        : {
            ...updated,
            size: await this.getSize(
              selector as Selector<'database' | 'snapshot' | 'branch'>,
              { trace },
            ),
          };

    this.logger?.info(
      `[${RemoteStorage.name}] [${formatDuration(operation.duration)}] updated metadata of ${selector.name}`,
      {
        labels: {
          component_name: RemoteStorage.name,
          resource_key: selector.key,
        },
        metadata: {
          trace_id: trace,
        },
      },
    );

    if (emit)
      this.events?.emit(
        ResourceSetMetadataEvent.type,
        new ResourceSetMetadataEvent({
          resource: selector,
          trace,
          metadata: res as MetadataFor<Selector>,
        }),
      );

    return res as ReturnedMetadataFor<S>;
  }

  public async getSize(
    selector: Selector<'database' | 'snapshot' | 'branch'>,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<number> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: ResourceGetSizeEvent.type,
      trace,
    });

    let size: number;

    if (this.cache && (await this.cache.has(selector, { trace, emit: false }))) {
      size = await this.cache.getSize(selector, { trace, emit: false });
    } else {
      const headers = {
        'X-Trace-Id': trace,
        ...(this.remote.auth
          ? { Authorization: `Bearer ${await this.remote.auth.credentials.serialize()}` }
          : {}),
      };

      size = await this.api.resources[':key{.*?}'].size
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
        .then((res) => convertResponse<{ size: number }>(res))
        .then(({ size }) => size);
    }

    this.logger?.info(
      `[${RemoteStorage.name}] [${formatDuration(operation.duration)}] retrieved size of ${selector.name} (${size} bytes)`,
      {
        labels: {
          component_name: RemoteStorage.name,
          resource_key: selector.key,
        },
        metadata: {
          trace_id: trace,
        },
      },
    );

    if (emit)
      this.events?.emit(
        ResourceGetSizeEvent.type,
        new ResourceGetSizeEvent({
          resource: selector,
          trace,
        }),
      );

    return size;
  }

  public async getContents(
    selector: Selector<'database' | 'snapshot' | 'branch'>,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<ByteStream> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: ResourceGetContentsEvent.type,
      trace,
    });

    let contents: ByteStream;

    if (this.cache && (await this.cache.has(selector, { trace, emit: false }))) {
      contents = await this.cache.getContents(selector, { trace, emit: false });
    } else {
      const headers = {
        'X-Trace-Id': trace,
        ...(this.remote.auth
          ? {
              Authorization: `Bearer ${await this.remote.auth.credentials.serialize()}`,
            }
          : {}),
      };

      contents = await this.api.resources[':key{.*?}'].contents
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
        .then((res) => convertBinaryResponse(res));
    }

    this.logger?.info(
      `[${RemoteStorage.name}] [${formatDuration(operation.duration)}] retrieved contents of ${selector.name} (${contents.length} bytes)`,
      {
        labels: {
          component_name: RemoteStorage.name,
          resource_key: selector.key,
        },
        metadata: {
          trace_id: trace,
        },
      },
    );

    if (emit)
      this.events?.emit(
        ResourceGetContentsEvent.type,
        new ResourceGetContentsEvent({ resource: selector, trace }),
      );

    return contents;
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
      ...(this.remote.auth
        ? { Authorization: `Bearer ${await this.remote.auth.credentials.serialize()}` }
        : {}),
    };

    switch (true) {
      case contents instanceof ByteStream: {
        if (this.cache && (await this.cache.has(selector, { trace, emit: false }))) {
          const [cacheStream, remoteStream] = splitStream(contents);

          const form = new FormData();
          form.append('resource', selector.key);
          form.append(
            'contents',
            new File([await byteStreamToBinary(remoteStream)], selector.id),
          );

          // Replace the contents on the remote instance.
          await this.api.resources[':key{.*?}'].contents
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
            .then((res) => convertResponse(res));

          // Purge the Resource from the cache.
          await this.cache.delete(selector, { trace, emit: false }).catch((err) => {
            if (err instanceof ResourceNotFoundError) return;
            throw err;
          });

          // Create the Resource on the cache.
          await this.cache.create(selector, {
            trace,
            emit: false,
            contents: cacheStream,
            checkParent: false,
          });
        } else {
          const form = new FormData();
          form.append('resource', selector.key);
          form.append(
            'contents',
            new File([await byteStreamToBinary(contents)], selector.id),
          );

          // Replace the contents on the remote instance.
          await this.api.resources[':key{.*?}'].contents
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
            .then((res) => convertResponse(res));

          if (emit)
            this.events?.emit(
              ResourceSetContentsEvent.type,
              new ResourceSetContentsEvent({ resource: selector, trace }),
            );
        }

        break;
      }

      case contents instanceof Uint8Array: {
        if (this.cache && (await this.cache.has(selector, { trace, emit: false }))) {
          const form = new FormData();
          form.append('resource', selector.key);
          form.append('contents', new File([contents], selector.id));

          // Replace the contents on the remote instance.
          await this.api.resources[':key{.*?}'].contents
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
            .then((res) => convertResponse(res));

          // Purge the Resource from the cache.
          await this.cache.delete(selector, { trace, emit: false }).catch((err) => {
            if (err instanceof ResourceNotFoundError) return;
            throw err;
          });

          // Create the Resource on the cache.
          await this.cache.create(selector, {
            trace,
            emit: false,
            contents,
            checkParent: false,
          });
        } else {
          const form = new FormData();
          form.append('resource', selector.key);
          form.append('contents', new File([contents], selector.id));

          // Replace the contents on the remote instance.
          await this.api.resources[':key{.*?}'].contents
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
            .then((res) => convertResponse(res));

          if (emit)
            this.events?.emit(
              ResourceSetContentsEvent.type,
              new ResourceSetContentsEvent({ resource: selector, trace }),
            );
        }

        break;
      }

      case contents instanceof Selector: {
        if (this.cache && (await this.cache.has(selector, { trace, emit: false }))) {
          const form = new FormData();
          form.append('resource', selector.key);
          form.append('contents', contents.key);

          // Replace the contents on the remote instance.
          await this.api.resources[':key{.*?}'].contents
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
            .then((res) => convertResponse(res));

          // Delete the Resource from the cache.
          await this.cache.delete(selector, { trace, emit: false }).catch((err) => {
            if (err instanceof ResourceNotFoundError) return;

            throw err;
          });

          // Invoke but not await `get` to replicate the Resource fresh.
          this.get(selector, { trace, emit: false });
        } else {
          const form = new FormData();
          form.append('resource', selector.key);
          form.append('contents', contents.key);

          // Replace the contents on the remote instance.
          await this.api.resources[':key{.*?}'].contents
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
            .then((res) => convertResponse(res));

          if (emit)
            this.events?.emit(
              ResourceSetContentsEvent.type,
              new ResourceSetContentsEvent({ resource: selector, trace }),
            );
        }

        break;
      }

      default:
        throw new Error(
          'Contents must be provided either as `ByteStream`, `Uint8Array`, or `Selector`',
        );
    }

    this.logger?.info(
      `[${RemoteStorage.name}] [${formatDuration(operation.duration)}] updated contents of ${selector.name}`,
      {
        labels: {
          component_name: RemoteStorage.name,
          resource_key: selector.key,
        },
        metadata: {
          trace_id: trace,
        },
      },
    );
  }

  public async query<T extends Array<Row>>(
    selector: Selector<'database' | 'snapshot' | 'branch'>,
    query: Query,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<StatementResult<T>> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: ResourceQueryEvent.type,
      trace,
    });

    let res: StatementResult<T> | null = null;

    const headers = {
      'X-Trace-Id': trace,
      ...(this.remote.auth
        ? {
            Authorization: `Bearer ${await this.remote.auth.credentials.serialize()}`,
          }
        : {}),
    };

    const form = new FormData();
    form.append('query', JSON.stringify(query));

    if (this.cache) {
      if (await this.cache.has(selector, { trace, emit: false })) {
        const writes = isWrite(query.statements);

        // If the Resource is cached and the query is read-only, apply it to the
        // locally replicated Resource.
        if (!writes) {
          res = await this.cache.query(selector, query, {
            ...opts,
            emit: false,
          });

          if (emit)
            this.events?.emit(
              ResourceQueryEvent.type,
              new ResourceQueryEvent({
                resource: selector,
                query,
                trace,
              }),
            );
        }

        if (!res)
          res = await Promise.all([
            // Process the query on the remote instance.
            this.api.resources[':key{.*?}'].query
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
              .then((res) => convertResponse<{ results: StatementResult<T> }>(res))
              .then(({ results }) => results),

            // Wait until the Transaction has been confirmed and applied to the
            // locally replicated Resource.
            writes
              ? new Promise<void>((resolve, reject) => {
                  const timeout = setTimeout(() => {
                    this.pending.delete(trace);

                    const error = new NetworkError(
                      'Did not receive operation confirmation in time',
                    );

                    this.logger?.error(
                      `[${RemoteStorage.name}] did not receive operation confirmation in time`,
                      {
                        labels: {
                          component_name: RemoteStorage.name,
                          resource_key: selector.key,
                        },
                        metadata: {
                          trace_id: trace,
                        },
                      },
                    );

                    this.onError?.(
                      new ErrorEvent({
                        trace,
                        error,
                      }),
                    );

                    // Free the Resource on this instance, causing its contents to be
                    // revalidated the next time it is accessed.
                    this.free(selector, opts).catch((err) => {
                      const error = err instanceof Error ? err : new Error(String(err));

                      this.logger?.error(
                        `[${RemoteStorage.name}] error freeing ${selector.name}: ${error.message}`,
                        {
                          labels: {
                            component_name: RemoteStorage.name,
                            resource_key: selector.key,
                          },
                          metadata: {
                            operation_id: operation.id,
                          },
                        },
                      );

                      this.onError?.(
                        new ErrorEvent({
                          trace,
                          error,
                        }),
                      );
                    });

                    reject(error);
                  }, 3_000);

                  // Add the operation to the Map of operations awaiting confirmation.
                  this.pending.set(trace, {
                    resolve: () => {
                      clearTimeout(timeout);
                      resolve();
                    },
                    reject: (error: Error) => {
                      clearTimeout(timeout);
                      reject(error);
                    },
                  });
                })
              : Promise.resolve(),
          ]).then(([res]) => res);
      } else {
        res = await this.api.resources[':key{.*?}'].query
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
          .then((res) => convertResponse<{ results: StatementResult<T> }>(res))
          .then(({ results }) => results);

        // If the Resource is not cached, invoke but not await `get` to trigger
        // the Resource to be replicated.
        this.get(selector, { trace, emit: false }).catch((err) =>
          this.onError?.(new ErrorEvent({ trace, error: err })),
        );

        if (emit)
          this.events?.emit(
            ResourceQueryEvent.type,
            new ResourceQueryEvent({
              resource: selector,
              query,
              trace,
            }),
          );
      }
    } else {
      res = await this.api.resources[':key{.*?}'].query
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
        .then((res) => convertResponse<StatementResult<T>>(res));

      if (emit)
        this.events?.emit(
          ResourceQueryEvent.type,
          new ResourceQueryEvent({
            resource: selector,
            query,
            trace,
          }),
        );
    }

    // Instead of applying the query to a possibly wrapped `Binding` instance
    // here, we wait for the `resource:query` event to be received from the
    // remote instance, which will cause the query to be applied to the
    // locally replicated Resource.

    return res as StatementResult<T>;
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

    // If replicated, remove the Resource from the cache.
    if (this.cache && (await this.cache.has(selector, { trace, emit: false })))
      await this.cache.delete(selector, { trace, emit: false }).catch((err) => {
        if (err instanceof ResourceNotFoundError) return;
        throw err;
      });

    // If a Subscription is open for the Resource, close it.
    if (this.ws?.channels.has(selector.key)) await this.ws.leave(selector.key);

    this.logger?.info(
      `[${RemoteStorage.name}] [${formatDuration(operation.duration)}] freed ${selector.name}`,
      {
        labels: {
          component_name: RemoteStorage.name,
          resource_key: selector.key,
        },
        metadata: {
          trace_id: trace,
        },
      },
    );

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

    // Check if the Resource exists.
    if (!(await this.has(selector, { trace, emit: false })))
      throw new ResourceNotFoundError(selector);

    // If replicated, remove the Resource from the cache.
    if (this.cache && (await this.cache.has(selector, { trace, emit: false })))
      await this.cache.delete(selector, { trace, emit: false });

    // If a Subscription is open for the Resource, close it.
    if (this.ws?.channels.has(selector.key)) await this.ws.leave(selector.key);

    const headers = {
      'X-Trace-Id': trace,
      ...(this.remote.auth
        ? { Authorization: `Bearer ${await this.remote.auth.credentials.serialize()}` }
        : {}),
    };

    await this.api.resources[':key{.*?}']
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
      .then((res) => convertResponse(res));

    this.logger?.info(
      `[${RemoteStorage.name}] [${formatDuration(operation.duration)}] deleted ${selector.name}`,
      {
        labels: {
          component_name: RemoteStorage.name,
          resource_key: selector.key,
        },
        metadata: {
          trace_id: trace,
        },
      },
    );

    if (emit)
      this.events?.emit(
        StorageDeleteEvent.type,
        new StorageDeleteEvent({ resource: selector, trace }),
      );
  }
}
