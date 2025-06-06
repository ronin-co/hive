import { apiClient, convertResponse } from '@sqlite-engine/api';
import {
  type Binding,
  type Credentials,
  type Driver,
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

export type StateConfig = {
  /**
   * `Driver` instance to use for creating `Binding` instances for locally
   * managed Resources.
   */
  driver: Driver;

  /**
   * `Storage` instance to use for caching binary contents of Resources.
   *
   * @default null
   */
  // cache?: Storage | null | undefined;
};

export type RemoteStorageConfig = {
  /**
   * Remote `Engine` instance connection details.
   */
  remote: RemoteConfig;

  /**
   * State configuration.
   *
   * Decides whether the `ReplicationStorage` instance will run in stateful
   * or stateless mode.
   *
   * When running in stateful mode, the contents of the Resource will be
   * streamed and updated locally as they are updated on the remote
   * `Engine` instance. This allows queries to be run against a local
   * replica of the Resource.
   *
   * When not running in stateful mode, queries will be run against the
   * remote `Engine` instance and always incur network latency.
   *
   * @default null
   */
  state?: StateConfig | null | undefined;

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
   * State configuration.
   */
  private readonly state: StateConfig | null = null;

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
   * Map containing References of all currently open Bindings.
   */
  private readonly bindings = new Map<string, Binding>();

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
    this.state = config.state ?? null;
    this.onError = config.onError ?? null;

    this.api = apiClient(this.remote.host);

    if (this.state) {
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

    this.logger?.warn(
      `[${RemoteStorage.name}] connection to remote lost, freeing ${this.bindings.size} dependent resources`,
      {
        labels: {
          component_name: RemoteStorage.name,
        },
        metadata: {
          operation_id: operation.id,
          operation_type: operation.type,
        },
      },
    );

    // Free all replicated Resources, causing them to be checked for
    // updates from the remote `Engine` instance when the connection is
    // re-established.
    for (const key of this.bindings.keys()) {
      const selector = Selector.fromKey(key);

      this.free(selector).catch((err) => {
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
            trace: null,
            error,
          }),
        );
      });
    }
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

        // Return if the Resource is not replicated.
        const binding = this.bindings.get(selector.key);
        if (!binding) return;

        // Check if a pending Operation is awaiting the received confirmation.
        const pending = event.trace ? (this.pending.get(event.trace) ?? null) : null;
        if (pending) pending.resolve();

        await binding
          .query(event.query, {
            trace,
          })
          .catch((err) => {
            const error = err instanceof Error ? err : new Error(String(err));

            this.logger?.error(
              `[${RemoteStorage.name}] applying query to ${selector.name}: ${error.message}`,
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

        this.logger?.info(
          `[${RemoteStorage.name}] contents of ${selector.name} updated, purging locally cached state`,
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
        });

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

    this.starting = new Promise((resolve, reject) => {
      if (!this.ws) {
        resolve(this);
        this.starting = null;

        return;
      }

      this.ws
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

          if (opts?.emit !== false)
            this.events?.emit(
              StorageStartEvent.type,
              new StorageStartEvent({
                trace,
              }),
            );

          resolve(this);
        })
        .catch((err) => {
          const error = err instanceof Error ? err : new Error(String(err));

          this.logger?.error(
            `[${RemoteStorage.name}] [${formatDuration(operation.duration)}] error connecting to remote: ${error.message}`,
            {
              labels: {
                component_name: RemoteStorage.name,
              },
              metadata: {
                trace_id: trace,
                error: JSON.stringify(serializeError(error)),
              },
            },
          );

          reject(err);
        })
        .finally(() => {
          this.starting = null;
        });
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

    this.stopping = new Promise((resolve) => {
      if (!this.ws) {
        resolve(this);
        this.stopping = null;

        return;
      }

      this.ws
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

          if (opts?.emit !== false)
            this.events?.emit(
              StorageStopEvent.type,
              new StorageStopEvent({
                trace,
              }),
            );

          resolve(this);
        })
        .catch((err) => {
          const error = err instanceof Error ? err : new Error(String(err));

          this.logger?.error(
            `[${RemoteStorage.name}] [${formatDuration(operation.duration)}] error closing websocket client: ${error.message}`,
            {
              labels: {
                component_name: RemoteStorage.name,
              },
              metadata: {
                trace_id: trace,
                error: JSON.stringify(serializeError(error)),
              },
            },
          );
        })
        .finally(() => {
          this.stopping = null;
        });
    });

    return this.stopping;
  }

  public async create(
    selector: Selector,
    contents: Uint8Array | Selector,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<Resource> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const headers = {
      'X-Trace-Id': trace,
      ...(this.remote.auth
        ? { Authorization: `Bearer ${await this.remote.auth.credentials.serialize()}` }
        : {}),
    };

    const form = new FormData();
    form.append('resource', JSON.stringify(selector.toJSON()));

    if (contents)
      form.append(
        'contents',
        contents instanceof Uint8Array
          ? new File([contents], selector.id)
          : JSON.stringify(contents.toJSON()),
      );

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

    const resource = await this.get(selector, { trace, emit: false });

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

    if (opts?.emit !== false)
      this.events?.emit(
        StorageCreateEvent.type,
        new StorageCreateEvent({
          resource: selector,
          trace,
        }),
      );

    return resource;
  }

  public async list(opts?: {
    parent?: Selector | null | undefined;
    trace?: Trace | null | undefined;
    emit?: boolean | null | undefined;
  }): Promise<Array<Selector>> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const headers = {
      'X-Trace-Id': trace,
      ...(this.remote.auth
        ? { Authorization: `Bearer ${await this.remote.auth.credentials.serialize()}` }
        : {}),
    };

    const res = await (opts?.parent
      ? this.api.resources[':key{.*?}'].resources.$get(
          {
            param: {
              key: opts?.parent?.key,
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
          parent: opts?.parent ?? null,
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
    const operation = new Operation({ trace });

    // Check if a Binding is currently open for the Resource.
    if (this.bindings.has(selector.key)) return true;

    const credentials = (await this.remote.auth?.credentials.serialize()) ?? null;

    const headers = {
      'X-Trace-Id': trace,
      ...(credentials ? { Authorization: `Bearer ${credentials}` } : {}),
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

    if (opts?.emit !== false)
      this.events?.emit(
        StorageHasEvent.type,
        new StorageHasEvent({
          resource: selector,
          trace,
        }),
      );

    return exists;
  }

  public async get(
    selector: Selector,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<Resource> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    let resource: Resource | null = null;

    // Check if a `Binding` instance is already loaded.
    if (this.bindings.has(selector.key))
      resource = new Resource({
        selector,
        storage: this,
      });

    if (!resource) {
      if (this.state) {
        // Join the Channel for the Resource.
        await this.ws?.join(selector.key);

        // TODO (@juriadams): Buffer received events in-memory and apply them on
        // the `Binding` instance once it has been created.

        const contents = await this.getContents(selector, { trace, emit: false }).catch(
          async (err) => {
            await this.ws?.leave(selector.key);

            throw err;
          },
        );

        const binding = await this.state.driver.bind(selector, contents, { trace });
        this.bindings.set(selector.key, binding);
      } else {
        const exists = await this.has(selector, { trace, emit: false });
        if (!exists) throw new ResourceNotFoundError(selector);
      }

      resource = new Resource({
        selector,
        storage: this,
      });
    }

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

    if (opts?.emit !== false)
      this.events?.emit(
        StorageGetEvent.type,
        new StorageGetEvent({
          resource: selector,
        }),
      );

    return resource;
  }

  public async getSize(
    selector: Selector,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<number> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    let size: number;

    const binding = this.bindings.get(selector.key);

    if (binding) {
      size = await binding.getSize({ trace });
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

    if (opts?.emit !== false)
      this.events?.emit(
        ResourceGetSizeEvent.type,
        new ResourceGetSizeEvent({
          resource: selector,
          trace,
        }),
      );

    return size;
  }

  public async getHash(
    selector: Selector,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<string> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    let hash: string;

    const binding = this.bindings.get(selector.key);

    if (binding) {
      hash = await binding.getHash({ trace });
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
              key: selector.key,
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
      `[${RemoteStorage.name}] [${formatDuration(operation.duration)}] retrieved hash of ${selector.name} (${hash})`,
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

    if (opts?.emit !== false)
      this.events?.emit(
        ResourceGetHashEvent.type,
        new ResourceGetHashEvent({
          resource: selector,
          trace,
        }),
      );

    return hash;
  }

  public async getContents(
    selector: Selector,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<Uint8Array> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const binding = this.bindings.get(selector.key);

    let contents: Uint8Array;

    if (binding) {
      contents = await binding.getContents({ trace });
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
        .then((res) => convertResponse(res, { binary: true }));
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

    if (opts?.emit !== false)
      this.events?.emit(
        ResourceGetContentsEvent.type,
        new ResourceGetContentsEvent({ resource: selector, trace }),
      );

    return contents;
  }

  public async setContents(
    selector: Selector,
    contents: Uint8Array | Selector,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const headers = {
      'X-Trace-Id': trace,
      ...(this.remote.auth
        ? { Authorization: `Bearer ${await this.remote.auth.credentials.serialize()}` }
        : {}),
    };

    const form = new FormData();
    form.append(
      'contents',
      contents instanceof Uint8Array
        ? new File([contents], selector.key)
        : JSON.stringify(contents.toJSON()),
    );

    await this.api.resources[':key{.*?}'].contents.$put(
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
    );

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

    if (opts?.emit !== false)
      this.events?.emit(
        ResourceSetContentsEvent.type,
        new ResourceSetContentsEvent({ resource: selector, trace }),
      );
  }

  public async query<T extends Array<Row>>(
    selector: Selector,
    query: Query,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<StatementResult<T>> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const binding = this.bindings.get(selector.key);
    if (binding && !isWrite(query.statements)) return binding.query(query, opts);

    // If running in stateful mode and no Binding is open for the Resource,
    // open one first.
    if (!binding && this.state) await this.get(selector, { trace, emit: false });

    const headers = {
      'X-Trace-Id': trace,
      ...(this.remote.auth
        ? { Authorization: `Bearer ${await this.remote.auth.credentials.serialize()}` }
        : {}),
    };

    const form = new FormData();
    form.append('query', JSON.stringify(query));

    const [res] = await Promise.all([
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
        .then((res) => convertResponse<StatementResult<T>>(res)),

      // If the `RemoteBinding` instance is stateful, wait for the
      // `resource:query` operation to be received from the remote instance,
      // confirming the propagation of the query.
      this.state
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
    ]);

    // Instead of applying the query to a possibly wrapped `Binding` instance
    // here, we wait for the `resource:query` event to be received from the
    // remote instance, which will cause the query to be applied to the
    // locally replicated Resource.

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
    const operation = new Operation({ trace });

    // If a Binding is currently open for the Resource, close it.
    const binding = this.bindings.get(selector.key);
    if (binding) {
      await binding.close({ trace });
      this.bindings.delete(selector.key);
    }

    // If the `WebSocketClient` is connected and a `Subscription` exists
    // for the Resource, unsubscribe from the WebSocket channel.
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

    if (opts?.emit !== false)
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
    const operation = new Operation({ trace });

    // If a Binding is currently open for the Resource, close it.
    const binding = this.bindings.get(selector.key);
    if (binding) {
      await binding.close({ trace });
      this.bindings.delete(selector.key);
    }

    // If the `WebSocketClient` is connected and a `Subscription` exists
    // for the Resource, unsubscribe from the WebSocket channel.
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

    if (opts?.emit !== false)
      this.events?.emit(
        StorageDeleteEvent.type,
        new StorageDeleteEvent({ resource: selector, trace }),
      );
  }
}
