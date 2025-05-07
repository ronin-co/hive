import { apiClient, convertResponse } from '@sqlite-engine/api';
import {
  type Binding,
  Branch,
  BranchDescriptor,
  type BranchFilter,
  type Credentials,
  Database,
  DatabaseDescriptor,
  type DatabaseFilter,
  type Driver,
  ErrorEvent,
  type EventEmitter,
  type EventMap,
  type Logger,
  NetworkError,
  Operation,
  type Query,
  ResourceBranchEvent,
  type ResourceDescriptor,
  type ResourceFilter,
  ResourceGetContentsEvent,
  ResourceGetHashEvent,
  ResourceGetSizeEvent,
  ResourceMergeEvent,
  ResourceNotFoundError,
  ResourceQueryEvent,
  ResourceRestoreEvent,
  ResourceSetContentsEvent,
  ResourceSetMetadataEvent,
  ResourceSnapshotEvent,
  type Row,
  type SerializedBranchDescriptor,
  type SerializedDatabaseDescriptor,
  type SerializedResourceMergeEvent,
  type SerializedResourceQueryEvent,
  type SerializedResourceRestoreEvent,
  type SerializedResourceSetContentsEvent,
  type SerializedResourceSetMetadataEvent,
  type SerializedSnapshotDescriptor,
  type SerializedStorageDeleteEvent,
  Snapshot,
  SnapshotDescriptor,
  type SnapshotFilter,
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
  getDescriptorFromIdentifier,
  isWrite,
  serializeError,
} from '@sqlite-engine/sdk';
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
    | SerializedResourceRestoreEvent
    | SerializedResourceMergeEvent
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
        | SerializedResourceRestoreEvent
        | SerializedResourceMergeEvent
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
    const operation = new Operation();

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
    for (const identifier of this.bindings.keys()) {
      const resource = getDescriptorFromIdentifier(identifier);

      this.free(resource).catch((err) => {
        const error = err instanceof Error ? err : new Error(String(err));

        this.logger?.error(
          `[${RemoteStorage.name}] error freeing ${resource.name}: ${error.message}`,
          {
            labels: {
              component_name: RemoteStorage.name,
              ...resource.labels,
            },
            metadata: {
              ...operation.labels,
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
  // biome-ignore lint/complexity/noExcessiveCognitiveComplexity: Negligible.
  private async handleMessage(
    channel: string | null,
    payload:
      | SerializedStorageDeleteEvent
      | SerializedResourceQueryEvent
      | SerializedResourceSetContentsEvent
      | SerializedResourceSetMetadataEvent
      | SerializedResourceRestoreEvent
      | SerializedResourceMergeEvent,
  ) {
    const trace = payload.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    switch (payload.type) {
      case StorageDeleteEvent.type: {
        const resource =
          payload.resource.type === 'snapshot'
            ? new SnapshotDescriptor({
                id: payload.resource.id,
                database: payload.resource.database,
              })
            : payload.resource.type === 'branch'
              ? new BranchDescriptor({
                  id: payload.resource.id,
                  database: payload.resource.database,
                })
              : new DatabaseDescriptor({
                  id: payload.resource.id,
                });

        const event = new StorageDeleteEvent({
          id: payload.id,
          trace,
          resource,
        });

        this.logger?.info(
          `[${RemoteStorage.name}] ${event.resource.name} was deleted, purging locally replicated state`,
          {
            labels: {
              component_name: RemoteStorage.name,
              ...event.resource.labels,
            },
            metadata: {
              trace_id: trace,
              ...operation.labels,
            },
          },
        );

        await this.free(event.resource, { trace }).catch((err) => {
          const error = err instanceof Error ? err : new Error(String(err));

          this.logger?.error(
            `[${RemoteStorage.name}] error freeing ${event.resource.name}: ${error.message}`,
            {
              labels: {
                component_name: RemoteStorage.name,
                ...event.resource.labels,
              },
              metadata: {
                trace_id: trace,
                ...operation.labels,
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
        const resource =
          payload.resource.type === 'snapshot'
            ? new SnapshotDescriptor({
                id: payload.resource.id,
                database: payload.resource.database,
              })
            : payload.resource.type === 'branch'
              ? new BranchDescriptor({
                  id: payload.resource.id,
                  database: payload.resource.database,
                })
              : new DatabaseDescriptor({
                  id: payload.resource.id,
                });

        const event = new ResourceQueryEvent({
          id: payload.id,
          trace,
          resource,
          query: payload.query,
        });

        // Return if the Resource is not replicated.
        const binding = this.bindings.get(event.resource.identifier);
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
              `[${RemoteStorage.name}] applying query to ${event.resource.name}: ${error.message}`,
              {
                labels: {
                  component_name: RemoteStorage.name,
                  ...event.resource.labels,
                },
                metadata: {
                  trace_id: trace,
                  ...operation.labels,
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
        const resource =
          payload.resource.type === 'snapshot'
            ? new SnapshotDescriptor({
                id: payload.resource.id,
                database: payload.resource.database,
              })
            : payload.resource.type === 'branch'
              ? new BranchDescriptor({
                  id: payload.resource.id,
                  database: payload.resource.database,
                })
              : new DatabaseDescriptor({
                  id: payload.resource.id,
                });

        const event = new ResourceSetContentsEvent({
          id: payload.id,
          trace,
          resource,
        });

        this.logger?.info(
          `[${RemoteStorage.name}] contents of ${event.resource.name} updated, purging locally cached state`,
          {
            labels: {
              component_name: RemoteStorage.name,
              ...event.resource.labels,
            },
            metadata: {
              trace_id: trace,
              ...operation.labels,
            },
          },
        );

        await this.free(event.resource, { trace }).catch((err) => {
          const error = err instanceof Error ? err : new Error(String(err));

          this.logger?.error(
            `[${RemoteStorage.name}] error freeing ${event.resource.name}: ${error.message}`,
            {
              labels: {
                component_name: RemoteStorage.name,
                ...event.resource.labels,
              },
              metadata: {
                trace_id: trace,
                ...operation.labels,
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
        const resource =
          payload.resource.type === 'snapshot'
            ? new SnapshotDescriptor({
                id: payload.resource.id,
                database: payload.resource.database,
              })
            : payload.resource.type === 'branch'
              ? new BranchDescriptor({
                  id: payload.resource.id,
                  database: payload.resource.database,
                })
              : new DatabaseDescriptor({
                  id: payload.resource.id,
                });

        // TODO (@juriadams): Implement together with full metadata support.

        const event = new ResourceSetMetadataEvent({
          id: payload.id,
          trace,
          resource,
        });

        // Propagate the event through the configured `EventEmitter` instance.
        this.events?.emit(event.type, event);

        break;
      }

      case ResourceRestoreEvent.type: {
        const database = new DatabaseDescriptor({
          id: payload.database.id,
        });

        const snapshot = new SnapshotDescriptor({
          id: payload.snapshot.id,
          database,
        });

        const event = new ResourceRestoreEvent({
          id: payload.id,
          database,
          snapshot,
          trace,
        });

        this.logger?.info(
          `[${RemoteStorage.name}] restored ${event.snapshot.name}, purging locally cached state`,
          {
            labels: {
              component_name: RemoteStorage.name,
              ...event.snapshot.labels,
            },
            metadata: {
              trace_id: trace,
              ...operation.labels,
            },
          },
        );

        await this.free(event.database, { trace }).catch((err) => {
          const error = err instanceof Error ? err : new Error(String(err));

          this.logger?.error(
            `[${RemoteStorage.name}] error freeing ${event.database.name}: ${error.message}`,
            {
              labels: {
                component_name: RemoteStorage.name,
                ...event.snapshot.labels,
              },
              metadata: {
                trace_id: trace,
                ...operation.labels,
                error: JSON.stringify(serializeError(error)),
              },
            },
          );
        });

        // Propagate the event through the configured `EventEmitter` instance.
        this.events?.emit(event.type, event);

        break;
      }

      case ResourceMergeEvent.type: {
        const database = new DatabaseDescriptor({
          id: payload.database.id,
        });

        const branch = new BranchDescriptor({
          id: payload.branch.id,
          database,
        });

        const event = new ResourceMergeEvent({
          id: payload.id,
          database,
          branch,
          trace,
        });

        this.logger?.info(
          `[${RemoteStorage.name}] merged ${event.branch.name}, purging locally cached state`,
          {
            labels: {
              component_name: RemoteStorage.name,
              ...event.branch.labels,
            },
            metadata: {
              trace_id: trace,
              ...operation.labels,
            },
          },
        );

        await this.free(event.database, { trace }).catch((err) => {
          const error = err instanceof Error ? err : new Error(String(err));

          this.logger?.error(
            `[${RemoteStorage.name}] error freeing ${event.database.name}: ${error.message}`,
            {
              labels: {
                component_name: RemoteStorage.name,
                ...event.branch.labels,
              },
              metadata: {
                trace_id: trace,
                ...operation.labels,
                error: JSON.stringify(serializeError(error)),
              },
            },
          );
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
              ...operation.labels,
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
            `[${RemoteStorage.name}] [${operation.duration.toFixed(2)}ms] connected websocket client`,
            {
              labels: {
                component_name: RemoteStorage.name,
              },
              metadata: {
                trace_id: trace,
                ...operation.labels,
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
            `[${RemoteStorage.name}] [${operation.duration.toFixed(2)}ms] error connecting to remote: ${error.message}`,
            {
              labels: {
                component_name: RemoteStorage.name,
              },
              metadata: {
                trace_id: trace,
                ...operation.labels,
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
            `[${RemoteStorage.name}] [${operation.duration.toFixed(2)}ms] closed websocket client`,
            {
              labels: {
                component_name: RemoteStorage.name,
              },
              metadata: {
                trace_id: trace,
                ...operation.labels,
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
            `[${RemoteStorage.name}] [${operation.duration.toFixed(2)}ms] error closing websocket client: ${error.message}`,
            {
              labels: {
                component_name: RemoteStorage.name,
              },
              metadata: {
                trace_id: trace,
                ...operation.labels,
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

  public create(
    resource: DatabaseDescriptor,
    contents: Uint8Array,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<Database>;

  public create(
    resource: SnapshotDescriptor,
    contents: Uint8Array,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<Snapshot>;

  public create(
    resource: BranchDescriptor,
    contents: Uint8Array,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<Branch>;

  // biome-ignore lint/complexity/noExcessiveCognitiveComplexity: Negligible.
  public async create(
    resource: ResourceDescriptor,
    contents: Uint8Array,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<Database | Snapshot | Branch> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const headers = {
      'X-Trace-Id': trace,
      ...(this.remote.auth
        ? { Authorization: `Bearer ${await this.remote.auth.credentials.serialize()}` }
        : {}),
    };

    const form = new FormData();
    form.append('id', resource.id);
    if (contents) form.append('contents', new Blob([contents]));

    resource instanceof SnapshotDescriptor
      ? await this.api.databases[':database'].snapshots
          .$put(
            {
              param: {
                database: resource.database.id,
              },
              form: {
                id: resource.id,
                contents: contents ? new File([contents], resource.id) : undefined,
              },
            },
            {
              headers,
            },
          )
          .then(convertResponse)
      : resource instanceof BranchDescriptor
        ? await this.api.databases[':database'].branches
            .$put(
              {
                param: {
                  database: resource.database.id,
                },
                form: {
                  id: resource.id,
                  contents: contents ? new File([contents], resource.id) : undefined,
                },
              },
              {
                headers,
              },
            )
            .then(convertResponse)
        : await this.api.databases
            .$put(
              {
                form: {
                  id: resource.id,
                  contents: contents ? new File([contents], resource.id) : undefined,
                },
              },
              {
                headers,
              },
            )
            .then(convertResponse);

    await this.get(resource as DatabaseDescriptor, { trace, emit: false });

    const res =
      resource instanceof SnapshotDescriptor
        ? new Snapshot({
            descriptor: resource,
            storage: this,
          })
        : resource instanceof BranchDescriptor
          ? new Branch({
              descriptor: resource,
              storage: this,
            })
          : new Database({
              descriptor: resource,
              storage: this,
            });

    this.logger?.info(
      `[${RemoteStorage.name}] [${operation.duration.toFixed(2)}ms] created ${resource.name}`,
      {
        labels: {
          component_name: RemoteStorage.name,
          ...resource.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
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

  public list(
    filter: DatabaseFilter,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<Array<DatabaseDescriptor>>;

  public list(
    filter: SnapshotFilter,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<Array<SnapshotDescriptor>>;

  public list(
    filter: BranchFilter,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<Array<BranchDescriptor>>;

  public async list(
    filter: ResourceFilter,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<
    Array<DatabaseDescriptor> | Array<SnapshotDescriptor> | Array<BranchDescriptor>
  > {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const headers = {
      'X-Trace-Id': trace,
      ...(this.remote.auth
        ? { Authorization: `Bearer ${await this.remote.auth.credentials.serialize()}` }
        : {}),
    };

    let res:
      | Array<DatabaseDescriptor>
      | Array<SnapshotDescriptor>
      | Array<BranchDescriptor>;

    switch (filter?.type) {
      case 'snapshot': {
        res = (await this.api.databases[':database'].snapshots
          .$get(
            {
              param: {
                database: filter.database.id,
              },
            },
            {
              headers,
            },
          )
          .then(convertResponse<Array<SerializedSnapshotDescriptor>>)
          .then((descriptors) =>
            descriptors.map((descriptor) => new SnapshotDescriptor(descriptor)),
          )) as Array<SnapshotDescriptor>;

        break;
      }

      case 'branch': {
        res = (await this.api.databases[':database'].branches
          .$get(
            {
              param: {
                database: filter.database.id,
              },
            },
            {
              headers,
            },
          )
          .then(convertResponse<Array<SerializedBranchDescriptor>>)
          .then((descriptors) =>
            descriptors.map((descriptor) => new BranchDescriptor(descriptor)),
          )) as Array<BranchDescriptor>;

        break;
      }

      default: {
        res = (await this.api.databases
          .$get(
            {},
            {
              headers,
            },
          )
          .then(convertResponse<Array<SerializedDatabaseDescriptor>>)
          .then((descriptors) =>
            descriptors.map((descriptor) => new DatabaseDescriptor(descriptor)),
          )) as Array<DatabaseDescriptor>;

        break;
      }
    }

    this.logger?.info(
      `[${RemoteStorage.name}] [${operation.duration.toFixed(2)}ms] listed ${res.length} resources`,
      {
        labels: {
          component_name: RemoteStorage.name,
        },
        metadata: {
          ...operation.labels,
        },
      },
    );

    if (opts?.emit !== false)
      this.events?.emit(
        StorageListEvent.type,
        new StorageListEvent({
          trace,
          filter,
          results: res.length,
        }),
      );

    return res;
  }

  public async has(
    resource: ResourceDescriptor,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<boolean> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    // Check if a Binding is currently open for the Resource.
    if (this.bindings.has(resource.identifier)) return true;

    const credentials = (await this.remote.auth?.credentials.serialize()) ?? null;

    const headers = {
      'X-Trace-Id': trace,
      ...(credentials ? { Authorization: `Bearer ${credentials}` } : {}),
    };

    let exists: boolean;

    switch (resource.type) {
      case 'snapshot': {
        const descriptor = resource as SnapshotDescriptor;

        const res = await this.api.databases[':database'].snapshots[':snapshot'].$get(
          {
            param: {
              database: descriptor.database.id,
              snapshot: descriptor.id,
            },
          },
          {
            headers,
          },
        );

        exists = await convertResponse<boolean>(res)
          .then(() => true)
          .catch((err) => {
            if (err instanceof ResourceNotFoundError) return false;
            throw err;
          });

        break;
      }

      case 'branch': {
        const descriptor = resource as BranchDescriptor;

        const res = await this.api.databases[':database'].branches[':branch'].$get(
          {
            param: {
              database: descriptor.database.id,
              branch: descriptor.id,
            },
          },
          {
            headers,
          },
        );

        exists = await convertResponse<boolean>(res)
          .then(() => true)
          .catch((err) => {
            if (err instanceof ResourceNotFoundError) return false;
            throw err;
          });

        break;
      }

      default: {
        const descriptor = resource as DatabaseDescriptor;

        const res = await this.api.databases[':database'].$get(
          {
            param: {
              database: descriptor.id,
            },
          },
          {
            headers,
          },
        );

        exists = await convertResponse<boolean>(res)
          .then(() => true)
          .catch((err) => {
            if (err instanceof ResourceNotFoundError) return false;
            throw err;
          });
      }
    }

    this.logger?.info(
      `[${RemoteStorage.name}] [${operation.duration.toFixed(2)}ms] checked if ${resource.name} exists: ${exists}`,
      {
        labels: {
          component_name: RemoteStorage.name,
          ...resource.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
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

  public get(
    resource: DatabaseDescriptor,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<Database>;

  public get(
    resource: SnapshotDescriptor,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<Snapshot>;

  public get(
    resource: BranchDescriptor,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<Branch>;

  // biome-ignore lint/complexity/noExcessiveCognitiveComplexity: Negligible.
  public async get(
    resource: ResourceDescriptor,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<Database | Snapshot | Branch> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    let res: Database | Snapshot | Branch | null = null;

    // Check if a `Binding` instance is already loaded.
    if (this.bindings.has(resource.identifier)) {
      res =
        resource.type === 'snapshot'
          ? new Snapshot({
              descriptor: resource,
              storage: this,
            })
          : resource.type === 'branch'
            ? new Branch({
                descriptor: resource,
                storage: this,
              })
            : new Database({
                descriptor: resource,
                storage: this,
              });
    }

    if (!res) {
      if (this.state) {
        // Join the Channel for the Resource.
        await this.ws?.join(resource.identifier);

        // TODO (@juriadams): Buffer received events in-memory and apply them on
        // the `Binding` instance once it has been created.

        const contents = await this.getContents(resource, { trace, emit: false });

        const binding = await this.state.driver.bind(resource, contents, { trace });
        this.bindings.set(resource.identifier, binding);
      } else {
        const exists = await this.has(resource, { trace, emit: false });
        if (!exists) throw new ResourceNotFoundError(resource);
      }

      res =
        resource.type === 'snapshot'
          ? new Snapshot({
              descriptor: resource,
              storage: this,
            })
          : resource.type === 'branch'
            ? new Branch({
                descriptor: resource,
                storage: this,
              })
            : new Database({
                descriptor: resource,
                storage: this,
              });
    }

    this.logger?.info(
      `[${RemoteStorage.name}] [${operation.duration.toFixed(2)}ms] retrieved ${resource.name}`,
      {
        labels: {
          component_name: RemoteStorage.name,
          ...resource.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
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
    resource: ResourceDescriptor,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<number> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    let size: number;

    const binding = this.bindings.get(resource.identifier);

    if (binding) {
      size = await binding.getSize({ trace });
    } else {
      const headers = {
        'X-Trace-Id': trace,
        ...(this.remote.auth
          ? { Authorization: `Bearer ${await this.remote.auth.credentials.serialize()}` }
          : {}),
      };

      switch (resource.type) {
        case 'snapshot': {
          const descriptor = resource as SnapshotDescriptor;

          size = await this.api.databases[':database'].snapshots[':snapshot'].size
            .$get(
              {
                param: {
                  database: descriptor.database.id,
                  snapshot: descriptor.id,
                },
              },
              {
                headers,
              },
            )
            .then(convertResponse<number>);

          break;
        }

        case 'branch': {
          const descriptor = resource as BranchDescriptor;

          size = await this.api.databases[':database'].branches[':branch'].size
            .$get(
              {
                param: {
                  database: descriptor.database.id,
                  branch: descriptor.id,
                },
              },
              {
                headers,
              },
            )
            .then(convertResponse<number>);

          break;
        }

        default: {
          const descriptor = resource as DatabaseDescriptor;

          size = await this.api.databases[':database'].size
            .$get(
              {
                param: {
                  database: descriptor.id,
                },
              },
              {
                headers,
              },
            )
            .then(convertResponse<number>);

          break;
        }
      }
    }

    this.logger?.info(
      `[${RemoteStorage.name}] [${operation.duration.toFixed(2)}ms] retrieved size of ${resource.name} (${size} bytes)`,
      {
        labels: {
          component_name: RemoteStorage.name,
          ...resource.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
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
    resource: ResourceDescriptor,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<string> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    let hash: string;

    const binding = this.bindings.get(resource.identifier);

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

      switch (resource.type) {
        case 'snapshot': {
          const descriptor = resource as SnapshotDescriptor;

          hash = await this.api.databases[':database'].snapshots[':snapshot'].hash
            .$get(
              {
                param: {
                  database: descriptor.database.id,
                  snapshot: descriptor.id,
                },
              },
              {
                headers,
              },
            )
            .then(convertResponse<string>);

          break;
        }

        case 'branch': {
          const descriptor = resource as BranchDescriptor;

          hash = await this.api.databases[':database'].branches[':branch'].hash
            .$get(
              {
                param: {
                  database: descriptor.database.id,
                  branch: descriptor.id,
                },
              },
              {
                headers,
              },
            )
            .then(convertResponse<string>);

          break;
        }

        default: {
          const descriptor = resource as DatabaseDescriptor;

          hash = await this.api.databases[':database'].hash
            .$get(
              {
                param: {
                  database: descriptor.id,
                },
              },
              {
                headers,
              },
            )
            .then(convertResponse<string>);

          break;
        }
      }
    }

    this.logger?.info(
      `[${RemoteStorage.name}] [${operation.duration.toFixed(2)}ms] retrieved hash of ${resource.name} (${hash})`,
      {
        labels: {
          component_name: RemoteStorage.name,
          ...resource.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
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
    resource: ResourceDescriptor,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<Uint8Array> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const binding = this.bindings.get(resource.identifier);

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

      switch (resource.type) {
        case 'snapshot': {
          const descriptor = resource as SnapshotDescriptor;

          contents = await this.api.databases[':database'].snapshots[':snapshot'].contents
            .$get(
              {
                param: {
                  database: descriptor.database.id,
                  snapshot: descriptor.id,
                },
              },
              {
                headers,
              },
            )
            .then((res) => convertResponse(res, { binary: true }));

          break;
        }

        case 'branch': {
          const descriptor = resource as BranchDescriptor;

          contents = await this.api.databases[':database'].branches[':branch'].contents
            .$get(
              {
                param: {
                  database: descriptor.database.id,
                  branch: descriptor.id,
                },
              },
              {
                headers,
              },
            )
            .then((res) => convertResponse(res, { binary: true }));

          break;
        }

        default: {
          const descriptor = resource as DatabaseDescriptor;

          contents = await this.api.databases[':database'].contents
            .$get(
              {
                param: {
                  database: descriptor.id,
                },
              },
              {
                headers,
              },
            )
            .then((res) => convertResponse(res, { binary: true }));

          break;
        }
      }
    }

    this.logger?.info(
      `[${RemoteStorage.name}] [${operation.duration.toFixed(2)}ms] retrieved contents of ${resource.name} (${contents.length} bytes)`,
      {
        labels: {
          component_name: RemoteStorage.name,
          ...resource.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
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

  public async setContents(
    resource: ResourceDescriptor,
    contents: Uint8Array,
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

    switch (resource.type) {
      case 'snapshot': {
        const descriptor = resource as SnapshotDescriptor;

        await this.api.databases[':database'].snapshots[':snapshot'].contents
          .$put(
            {
              param: {
                database: descriptor.database.id,
                snapshot: descriptor.id,
              },
            },
            {
              headers,
              init: {
                body: contents,
              },
            },
          )
          .then(convertResponse);

        break;
      }

      case 'branch': {
        const descriptor = resource as BranchDescriptor;

        await this.api.databases[':database'].branches[':branch'].contents
          .$put(
            {
              param: {
                database: descriptor.database.id,
                branch: descriptor.id,
              },
            },
            {
              headers,
              init: {
                body: contents,
              },
            },
          )
          .then(convertResponse);

        break;
      }

      default: {
        const descriptor = resource as DatabaseDescriptor;

        await this.api.databases[':database'].contents
          .$put(
            {
              param: {
                database: descriptor.id,
              },
            },
            {
              headers,
              init: {
                body: contents,
              },
            },
          )
          .then(convertResponse);

        break;
      }
    }

    this.logger?.info(
      `[${RemoteStorage.name}] [${operation.duration.toFixed(2)}ms] set contents of ${resource.name} (${contents.length} bytes)`,
      {
        labels: {
          component_name: RemoteStorage.name,
          ...resource.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
        },
      },
    );

    if (opts?.emit !== false)
      this.events?.emit(
        ResourceSetContentsEvent.type,
        new ResourceSetContentsEvent({ resource, trace }),
      );
  }

  public async query<T extends Array<Row>>(
    resource: ResourceDescriptor,
    query: Query,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<StatementResult<T>> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const binding = this.bindings.get(resource.identifier);
    if (binding && !isWrite(query.statements)) return binding.query(query, opts);

    // If running in stateful mode and no Binding is open for the Resource,
    // open one first.
    if (!binding && this.state)
      await this.get(resource as DatabaseDescriptor, { trace, emit: false });

    const headers = {
      'X-Trace-Id': trace,
      ...(this.remote.auth
        ? { Authorization: `Bearer ${await this.remote.auth.credentials.serialize()}` }
        : {}),
    };

    const [res] = await Promise.all([
      resource instanceof SnapshotDescriptor
        ? this.api.databases[':database'].snapshots[':snapshot'].query
            .$post(
              {
                param: {
                  database: resource.database.id,
                  snapshot: resource.id,
                },
                json: {
                  query,
                },
              },
              {
                headers,
              },
            )
            .then((res) => convertResponse<StatementResult<T>>(res))
        : resource instanceof BranchDescriptor
          ? this.api.databases[':database'].branches[':branch'].query
              .$post(
                {
                  param: {
                    database: resource.database.id,
                    branch: resource.id,
                  },
                  json: {
                    query,
                  },
                },
                {
                  headers,
                },
              )
              .then((res) => convertResponse<StatementResult<T>>(res))
          : this.api.databases[':database'].query
              .$post(
                {
                  param: {
                    database: resource.id,
                  },
                  json: {
                    query,
                  },
                },
                {
                  headers,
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
                    ...resource.labels,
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
                      ...resource.labels,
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
    resource: ResourceDescriptor,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    // If a Binding is currently open for the Resource, close it.
    const binding = this.bindings.get(resource.identifier);
    if (binding) {
      await binding.close({ trace });
      this.bindings.delete(resource.identifier);
    }

    // If the `WebSocketClient` is connected and a `Subscription` exists
    // for the Resource, unsubscribe from the WebSocket channel.
    if (this.ws?.channels.has(resource.identifier))
      await this.ws.leave(resource.identifier);

    this.logger?.info(
      `[${RemoteStorage.name}] [${operation.duration.toFixed(2)}ms] freed ${resource.name}`,
      {
        labels: {
          component_name: RemoteStorage.name,
          ...resource.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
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
    resource: ResourceDescriptor,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    // If a Binding is currently open for the Resource, close it.
    const binding = this.bindings.get(resource.identifier);
    if (binding) {
      await binding.close({ trace });
      this.bindings.delete(resource.identifier);
    }

    // If the `WebSocketClient` is connected and a `Subscription` exists
    // for the Resource, unsubscribe from the WebSocket channel.
    if (this.ws?.channels.has(resource.identifier))
      await this.ws.leave(resource.identifier);

    const headers = {
      'X-Trace-Id': trace,
      ...(this.remote.auth
        ? { Authorization: `Bearer ${await this.remote.auth.credentials.serialize()}` }
        : {}),
    };

    resource instanceof SnapshotDescriptor
      ? await this.api.databases[':database'].snapshots[':snapshot']
          .$delete(
            {
              param: {
                database: resource.database.id,
                snapshot: resource.id,
              },
            },
            {
              headers,
            },
          )
          .then(convertResponse)
      : resource instanceof BranchDescriptor
        ? await this.api.databases[':database'].branches[':branch']
            .$delete(
              {
                param: {
                  database: resource.database.id,
                  branch: resource.id,
                },
              },
              {
                headers,
              },
            )
            .then(convertResponse)
        : await this.api.databases[':database']
            .$delete(
              {
                param: {
                  database: resource.id,
                },
              },
              {
                headers,
              },
            )
            .then(convertResponse);

    this.logger?.info(
      `[${RemoteStorage.name}] [${operation.duration.toFixed(2)}ms] deleted ${resource.name}`,
      {
        labels: {
          component_name: RemoteStorage.name,
          ...resource.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
        },
      },
    );

    if (opts?.emit !== false)
      this.events?.emit(
        StorageDeleteEvent.type,
        new StorageDeleteEvent({ resource, trace }),
      );
  }

  public async snapshot(
    source: DatabaseDescriptor,
    target: SnapshotDescriptor,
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

    await this.api.databases[':database'].snapshot
      .$post(
        {
          param: {
            database: source.id,
          },
          json: {
            id: target.id,
          },
        },
        {
          headers,
        },
      )
      .then(convertResponse);

    this.logger?.info(
      `[${RemoteStorage.name}] [${operation.duration.toFixed(2)}ms] created ${target.name}`,
      {
        labels: {
          component_name: RemoteStorage.name,
          ...target.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
        },
      },
    );

    if (opts?.emit !== false)
      this.events?.emit(
        ResourceSnapshotEvent.type,
        new ResourceSnapshotEvent({
          database: source,
          snapshot: target,
          trace,
        }),
      );
  }

  public async restore(
    source: SnapshotDescriptor,
    target: DatabaseDescriptor,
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

    await this.api.databases[':database'].snapshots[':snapshot'].restore
      .$post(
        {
          param: {
            database: target.id,
            snapshot: source.id,
          },
        },
        {
          headers,
        },
      )
      .then(convertResponse);

    this.logger?.info(
      `[${RemoteStorage.name}] [${operation.duration.toFixed(2)}ms] restored ${source.name}`,
      {
        labels: {
          component_name: RemoteStorage.name,
          ...source.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
        },
      },
    );

    if (opts?.emit !== false)
      this.events?.emit(
        ResourceRestoreEvent.type,
        new ResourceRestoreEvent({
          snapshot: source,
          database: target,
          trace,
        }),
      );
  }

  public async branch(
    source: DatabaseDescriptor,
    target: BranchDescriptor,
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

    await this.api.databases[':database'].branch
      .$post(
        {
          param: {
            database: source.id,
          },
          json: {
            id: target.id,
          },
        },
        {
          headers,
        },
      )
      .then(convertResponse);

    this.logger?.info(
      `[${RemoteStorage.name}] [${operation.duration.toFixed(2)}ms] created ${target.name}`,
      {
        labels: {
          component_name: RemoteStorage.name,
          ...target.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
        },
      },
    );

    if (opts?.emit !== false)
      this.events?.emit(
        ResourceBranchEvent.type,
        new ResourceBranchEvent({
          database: source,
          branch: target,
          trace,
        }),
      );
  }

  public async merge(
    source: BranchDescriptor,
    target: DatabaseDescriptor,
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

    await this.api.databases[':database'].branches[':branch'].merge
      .$post(
        {
          param: {
            database: target.id,
            branch: source.id,
          },
        },
        {
          headers,
        },
      )
      .then(convertResponse);

    this.logger?.info(
      `[${RemoteStorage.name}] [${operation.duration.toFixed(2)}ms] merged ${source.name}`,
      {
        labels: {
          component_name: RemoteStorage.name,
          ...source.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
        },
      },
    );

    if (opts?.emit !== false)
      this.events?.emit(
        ResourceMergeEvent.type,
        new ResourceMergeEvent({
          branch: source,
          database: target,
          trace,
        }),
      );
  }
}
