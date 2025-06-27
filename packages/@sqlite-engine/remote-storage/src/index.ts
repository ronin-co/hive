import { apiClient, convertBinaryResponse, convertResponse } from '@sqlite-engine/api';
import {
  type Credentials,
  ErrorEvent,
  type EventEmitter,
  type EventMap,
  type Logger,
  NetworkError,
  Operation,
  type Query,
  Resource,
  ResourceGetContentsEvent,
  ResourceGetHashEvent,
  ResourceGetSizeEvent,
  ResourceNotFoundError,
  ResourceQueryEvent,
  ResourceSetContentsEvent,
  ResourceSetMetadataEvent,
  type Row,
  Selector,
  type SerializedResourceQueryEvent,
  type SerializedResourceSetContentsEvent,
  type SerializedResourceSetMetadataEvent,
  type SerializedSelector,
  type SerializedStorageDeleteEvent,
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
  type Trace,
  isWrite,
  serializeError,
} from '@sqlite-engine/sdk';
import { formatDuration } from '@sqlite-engine/sdk/format';
import { WebSocketClient } from '@sqlite-engine/sockets';
import {
  ByteStream,
  binaryToByteStream,
  byteStreamToBinary,
  splitStream,
} from '@sqlite-engine/streams';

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
        if (!(this.cache && (await this.cache.has(selector, { trace })))) return;

        // Apply the query to the locally replicated Resource.
        await this.cache
          .query(selector, event.query, {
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

        // TODO (@juriadams): Implement together with full metadata support.

        const event = new ResourceSetMetadataEvent({
          id: payload.id,
          trace,
          resource: selector,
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
    const operation = new Operation({ trace });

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

      if (opts?.emit !== false)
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
    const operation = new Operation({ trace });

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

      if (opts?.emit !== false)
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

  public async create(
    selector: Selector | Resource,
    contents: ByteStream | Uint8Array | Selector | Resource,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<Resource> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const resource = selector instanceof Resource ? selector.selector : selector;

    // If the Resource has a parent, check if the parent exists.
    if (resource.parent && !(await this.has(resource.parent, { trace, emit: false })))
      throw new ResourceNotFoundError(resource.parent);

    const headers = {
      'X-Trace-Id': trace,
      ...(this.remote.auth
        ? { Authorization: `Bearer ${await this.remote.auth.credentials.serialize()}` }
        : {}),
    };

    switch (true) {
      case contents instanceof ByteStream: {
        const [cacheStream, remoteStream] = splitStream(contents);

        const form = new FormData();
        form.append('resource', resource.key);
        form.append(
          'contents',
          new File([await byteStreamToBinary(remoteStream)], resource.id),
        );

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
        if (this.cache) await this.cache.create(resource, cacheStream, { trace });

        break;
      }

      case contents instanceof Uint8Array: {
        const remoteStream = binaryToByteStream(contents);

        const form = new FormData();
        form.append('resource', resource.key);
        form.append('contents', new File([contents], resource.id));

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
        if (this.cache) await this.cache.create(resource, remoteStream, { trace });

        break;
      }

      case contents instanceof Selector: {
        const form = new FormData();
        form.append('resource', resource.key);
        form.append('contents', contents.key);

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

        // If a cache is configured, the Resource will automatically be
        // added to it.

        break;
      }

      case contents instanceof Resource: {
        const form = new FormData();
        form.append('resource', resource.key);
        form.append('contents', contents.selector.key);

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

        // If a cache is configured, the Resource will automatically be
        // added to it.

        break;
      }

      default:
        throw new Error(
          'Contents must be provided either as `ByteStream`, `Uint8Array`, `Selector` or `Resource`',
        );
    }

    const res = this.cache
      ? await this.get(resource, { trace, emit: false })
      : new Resource({
          selector: resource,
          storage: this,
        });

    this.logger?.info(
      `[${RemoteStorage.name}] [${formatDuration(operation.duration)}] created ${resource.name}`,
      {
        labels: {
          component_name: RemoteStorage.name,
          resource_key: resource.key,
        },
        metadata: {
          trace_id: trace,
        },
      },
    );

    if (opts?.emit !== false)
      this.events?.emit(
        StorageCreateEvent.type,
        new StorageCreateEvent({
          resource,
          trace,
        }),
      );

    return res;
  }

  public async list(opts?: {
    parent?: Selector | Resource | null | undefined;
    trace?: Trace | null | undefined;
    emit?: boolean | null | undefined;
  }): Promise<Array<Selector>> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const parent =
      opts?.parent instanceof Resource ? opts?.parent.selector : opts?.parent;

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
      .then((res) => convertResponse<{ resources: Array<SerializedSelector> }>(res))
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

    if (opts?.emit !== false)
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
    selector: Selector | Resource,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<boolean> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const resource = selector instanceof Resource ? selector.selector : selector;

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
            key: resource.key,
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
      `[${RemoteStorage.name}] [${formatDuration(operation.duration)}] checked if ${resource.name} exists: ${exists}`,
      {
        labels: {
          component_name: RemoteStorage.name,
          resource_key: resource.key,
        },
        metadata: {
          trace_id: trace,
        },
      },
    );

    if (opts?.emit !== false)
      this.events?.emit(
        StorageHasEvent.type,
        new StorageHasEvent({
          resource,
          trace,
        }),
      );

    return exists;
  }

  public async get(
    selector: Selector | Resource,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<Resource> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const resource = selector instanceof Resource ? selector.selector : selector;

    const headers = {
      'X-Trace-Id': trace,
      ...(this.remote.auth
        ? { Authorization: `Bearer ${await this.remote.auth.credentials.serialize()}` }
        : {}),
    };

    if (this.cache) {
      // If not already joined, join the replication Channel for the Resource.
      if (!this.ws?.channels.has(resource.key)) await this.ws?.join(resource.key);

      // TODO (@juriadams): Buffer received updates in-memory and apply them on
      // the `Binding` instance once it has been created.

      // Check if the Resource is already cached and if it is, check if it has
      // become stale.
      if (await this.cache.has(resource, { trace })) {
        const local = await this.cache.getHash(resource, { trace });

        const remote = await this.api.resources[':key{.*?}'].hash
          .$get(
            {
              param: {
                key: resource.key,
              },
            },
            {
              headers,
            },
          )
          .then((res) => convertResponse<{ hash: string }>(res))
          .then(({ hash }) => hash);

        // If the hashes differ, delete the stale Resource from the cache and pull it fresh.
        if (local !== remote) {
          await this.cache.delete(resource, { trace });

          const contents = await this.getContents(resource, { trace, emit: false });

          this.cache.create(resource, contents, { trace });
        }
      } else {
        // If the Resource is not cached, pull it fresh.
        const contents = await this.getContents(resource, { trace, emit: false });

        await this.cache.create(resource, contents, { trace });
      }
    }

    const res = new Resource({
      selector: resource,
      storage: this,
    });

    this.logger?.info(
      `[${RemoteStorage.name}] [${formatDuration(operation.duration)}] retrieved ${resource.name}`,
      {
        labels: {
          component_name: RemoteStorage.name,
          resource_key: resource.key,
        },
        metadata: {
          trace_id: trace,
        },
      },
    );

    if (opts?.emit !== false)
      this.events?.emit(
        StorageGetEvent.type,
        new StorageGetEvent({
          resource,
        }),
      );

    return res;
  }

  public async getSize(
    selector: Selector | Resource,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<number> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const resource = selector instanceof Resource ? selector.selector : selector;

    let size: number;

    if (this.cache && (await this.cache.has(resource, { trace }))) {
      size = await this.cache.getSize(resource, { trace });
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
              key: resource.key,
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
      `[${RemoteStorage.name}] [${formatDuration(operation.duration)}] retrieved size of ${resource.name} (${size} bytes)`,
      {
        labels: {
          component_name: RemoteStorage.name,
          resource_key: resource.key,
        },
        metadata: {
          trace_id: trace,
        },
      },
    );

    if (opts?.emit !== false)
      this.events?.emit(
        ResourceGetSizeEvent.type,
        new ResourceGetSizeEvent({
          resource,
          trace,
        }),
      );

    return size;
  }

  public async getHash(
    selector: Selector | Resource,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<string> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const resource = selector instanceof Resource ? selector.selector : selector;

    let hash: string;

    if (this.cache && (await this.cache.has(resource, { trace }))) {
      hash = await this.cache.getHash(resource, { trace });
    } else {
      const headers = {
        'X-Trace-Id': trace,
        ...(this.remote.auth
          ? {
              Authorization: `Bearer ${await this.remote.auth.credentials.serialize()}`,
            }
          : {}),
      };

      hash = await this.api.resources[':key{.*?}'].hash
        .$get(
          {
            param: {
              key: resource.key,
            },
          },
          {
            headers,
          },
        )
        .then((res) => convertResponse<{ hash: string }>(res))
        .then(({ hash }) => hash);
    }

    this.logger?.info(
      `[${RemoteStorage.name}] [${formatDuration(operation.duration)}] retrieved hash of ${resource.name} (${hash})`,
      {
        labels: {
          component_name: RemoteStorage.name,
          resource_key: resource.key,
        },
        metadata: {
          trace_id: trace,
        },
      },
    );

    if (opts?.emit !== false)
      this.events?.emit(
        ResourceGetHashEvent.type,
        new ResourceGetHashEvent({
          resource,
          trace,
        }),
      );

    return hash;
  }

  public async getContents(
    selector: Selector | Resource,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<ByteStream> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const resource = selector instanceof Resource ? selector.selector : selector;

    let contents: ByteStream;

    if (this.cache && (await this.cache.has(resource, { trace }))) {
      contents = await this.cache.getContents(resource, { trace });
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
              key: resource.key,
            },
          },
          {
            headers,
          },
        )
        .then((res) => convertBinaryResponse(res));
    }

    this.logger?.info(
      `[${RemoteStorage.name}] [${formatDuration(operation.duration)}] retrieved contents of ${resource.name} (${contents.length} bytes)`,
      {
        labels: {
          component_name: RemoteStorage.name,
          resource_key: resource.key,
        },
        metadata: {
          trace_id: trace,
        },
      },
    );

    if (opts?.emit !== false)
      this.events?.emit(
        ResourceGetContentsEvent.type,
        new ResourceGetContentsEvent({ resource, trace }),
      );

    return contents;
  }

  // biome-ignore lint/complexity/noExcessiveCognitiveComplexity: Negligible.
  public async setContents(
    selector: Selector | Resource,
    contents: ByteStream | Uint8Array | Selector | Resource,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const resource = selector instanceof Resource ? selector.selector : selector;

    const headers = {
      'X-Trace-Id': trace,
      ...(this.remote.auth
        ? { Authorization: `Bearer ${await this.remote.auth.credentials.serialize()}` }
        : {}),
    };

    switch (true) {
      case contents instanceof ByteStream: {
        if (this.cache && (await this.cache.has(resource, { trace }))) {
          const [cacheStream, remoteStream] = splitStream(contents);

          const form = new FormData();
          form.append('resource', resource.key);
          form.append(
            'contents',
            new File([await byteStreamToBinary(remoteStream)], resource.id),
          );

          // Replace the contents on the remote instance.
          await this.api.resources[':key{.*?}'].contents
            .$put(
              {
                param: {
                  key: resource.key,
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
          await this.cache.delete(resource, { trace }).catch((err) => {
            if (err instanceof ResourceNotFoundError) return;
            throw err;
          });

          // Create the Resource on the cache.
          await this.cache.create(resource, cacheStream, { trace });
        } else {
          const form = new FormData();
          form.append('resource', resource.key);
          form.append(
            'contents',
            new File([await byteStreamToBinary(contents)], resource.id),
          );

          // Replace the contents on the remote instance.
          await this.api.resources[':key{.*?}'].contents
            .$put(
              {
                param: {
                  key: resource.key,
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

          if (opts?.emit !== false)
            this.events?.emit(
              ResourceSetContentsEvent.type,
              new ResourceSetContentsEvent({ resource, trace }),
            );
        }

        break;
      }

      case contents instanceof Uint8Array: {
        if (this.cache && (await this.cache.has(resource, { trace }))) {
          const form = new FormData();
          form.append('resource', resource.key);
          form.append('contents', new File([contents], resource.id));

          // Replace the contents on the remote instance.
          await this.api.resources[':key{.*?}'].contents
            .$put(
              {
                param: {
                  key: resource.key,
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
          await this.cache.delete(resource, { trace }).catch((err) => {
            if (err instanceof ResourceNotFoundError) return;
            throw err;
          });

          // Create the Resource on the cache.
          await this.cache.create(resource, contents, { trace });
        } else {
          const form = new FormData();
          form.append('resource', resource.key);
          form.append('contents', new File([contents], resource.id));

          // Replace the contents on the remote instance.
          await this.api.resources[':key{.*?}'].contents
            .$put(
              {
                param: {
                  key: resource.key,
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

          if (opts?.emit !== false)
            this.events?.emit(
              ResourceSetContentsEvent.type,
              new ResourceSetContentsEvent({ resource, trace }),
            );
        }

        break;
      }

      case contents instanceof Selector: {
        if (this.cache && (await this.cache.has(resource, { trace }))) {
          const form = new FormData();
          form.append('resource', resource.key);
          form.append('contents', contents.key);

          // Replace the contents on the remote instance.
          await this.api.resources[':key{.*?}'].contents
            .$put(
              {
                param: {
                  key: resource.key,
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
          await this.cache.delete(resource, { trace }).catch((err) => {
            if (err instanceof ResourceNotFoundError) return;

            throw err;
          });

          // Invoke but not await `get` to replicate the Resource fresh.
          this.get(resource, { trace, emit: false });
        } else {
          const form = new FormData();
          form.append('resource', resource.key);
          form.append('contents', contents.key);

          // Replace the contents on the remote instance.
          await this.api.resources[':key{.*?}'].contents
            .$put(
              {
                param: {
                  key: resource.key,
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

          if (opts?.emit !== false)
            this.events?.emit(
              ResourceSetContentsEvent.type,
              new ResourceSetContentsEvent({ resource, trace }),
            );
        }

        break;
      }

      case contents instanceof Resource: {
        if (this.cache && (await this.cache.has(resource, { trace }))) {
          // Replace the contents on the remote instance.
          const form = new FormData();
          form.append('resource', resource.key);
          form.append('contents', contents.selector.key);

          // Replace the contents on the remote instance.
          await this.api.resources[':key{.*?}'].contents
            .$put(
              {
                param: {
                  key: resource.key,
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
          await this.cache.delete(resource, { trace }).catch((err) => {
            if (err instanceof ResourceNotFoundError) return;

            throw err;
          });

          // Invoke but not await `get` to replicate the Resource fresh.
          this.get(resource, { trace, emit: false });
        } else {
          // Replace the contents on the remote instance.
          const form = new FormData();
          form.append('resource', resource.key);
          form.append('contents', contents.selector.key);

          await this.api.resources[':key{.*?}'].contents
            .$put(
              {
                param: {
                  key: resource.key,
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

          if (opts?.emit !== false)
            this.events?.emit(
              ResourceSetContentsEvent.type,
              new ResourceSetContentsEvent({ resource, trace }),
            );
        }

        break;
      }

      default:
        throw new Error(
          'Contents must be provided either as `ByteStream`, `Uint8Array`, `Selector` or `Resource`',
        );
    }

    this.logger?.info(
      `[${RemoteStorage.name}] [${formatDuration(operation.duration)}] updated contents of ${resource.name}`,
      {
        labels: {
          component_name: RemoteStorage.name,
          resource_key: resource.key,
        },
        metadata: {
          trace_id: trace,
        },
      },
    );
  }

  // biome-ignore lint/complexity/noExcessiveCognitiveComplexity: Negligible.
  public async query<T extends Array<Row>>(
    selector: Selector | Resource,
    query: Query,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<StatementResult<T>> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const resource = selector instanceof Resource ? selector.selector : selector;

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
      if (await this.cache.has(resource, { trace })) {
        const writes = isWrite(query.statements);

        // If the Resource is cached and the query is read-only, apply it to the
        // locally replicated Resource.
        if (!writes) {
          res = await this.cache.query(resource, query, opts);

          this.events?.emit(
            ResourceQueryEvent.type,
            new ResourceQueryEvent({
              resource,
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
                    key: resource.key,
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
                          resource_key: resource.key,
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
                    this.free(resource, opts).catch((err) => {
                      const error = err instanceof Error ? err : new Error(String(err));

                      this.logger?.error(
                        `[${RemoteStorage.name}] error freeing ${resource.name}: ${error.message}`,
                        {
                          labels: {
                            component_name: RemoteStorage.name,
                            resource_key: resource.key,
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
                key: resource.key,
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
        this.get(resource, { trace, emit: false }).catch((err) =>
          this.onError?.(new ErrorEvent({ trace, error: err })),
        );

        this.events?.emit(
          ResourceQueryEvent.type,
          new ResourceQueryEvent({
            resource,
            query,
            trace,
          }),
        );
      }
    } else {
      // If no cache is configured, query the remote instance directly.
      res = await this.api.resources[':key{.*?}'].query
        .$post(
          {
            param: {
              key: resource.key,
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

      this.events?.emit(
        ResourceQueryEvent.type,
        new ResourceQueryEvent({
          resource,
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
    selector: Selector | Resource,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const resource = selector instanceof Resource ? selector.selector : selector;

    // If a cache is configured and the Resource is currently cached, delete it.
    if (this.cache && (await this.cache.has(resource, { trace })))
      await this.cache.delete(resource, { trace }).catch((err) => {
        if (err instanceof ResourceNotFoundError) return;

        throw err;
      });

    // If the `WebSocketClient` is connected and a `Subscription` exists
    // for the Resource, unsubscribe from the WebSocket channel.
    if (this.ws?.channels.has(resource.key)) await this.ws.leave(resource.key);

    this.logger?.info(
      `[${RemoteStorage.name}] [${formatDuration(operation.duration)}] freed ${resource.name}`,
      {
        labels: {
          component_name: RemoteStorage.name,
          resource_key: resource.key,
        },
        metadata: {
          trace_id: trace,
        },
      },
    );

    if (opts?.emit !== false)
      this.events?.emit(
        StorageFreeEvent.type,
        new StorageFreeEvent({
          resource,
          trace,
        }),
      );
  }

  public async delete(
    selector: Selector | Resource,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const resource = selector instanceof Resource ? selector.selector : selector;

    // Check if the Resource exists.
    if (!(await this.has(resource, { trace, emit: false })))
      throw new ResourceNotFoundError(resource);

    // If a cache is configured and the Resource is currently cached, delete it.
    if (this.cache && (await this.cache.has(resource, { trace })))
      await this.cache.delete(resource, { trace }).catch((err) => {
        if (err instanceof ResourceNotFoundError) return;

        throw err;
      });

    // If the `WebSocketClient` is connected and a `Subscription` exists
    // for the Resource, unsubscribe from the WebSocket channel.
    if (this.ws?.channels.has(resource.key)) await this.ws.leave(resource.key);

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
            key: resource.key,
          },
        },
        {
          headers,
        },
      )
      .then((res) => convertResponse(res));

    this.logger?.info(
      `[${RemoteStorage.name}] [${formatDuration(operation.duration)}] deleted ${resource.name}`,
      {
        labels: {
          component_name: RemoteStorage.name,
          resource_key: resource.key,
        },
        metadata: {
          trace_id: trace,
        },
      },
    );

    if (opts?.emit !== false)
      this.events?.emit(
        StorageDeleteEvent.type,
        new StorageDeleteEvent({ resource, trace }),
      );
  }
}
