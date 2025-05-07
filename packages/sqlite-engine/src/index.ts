export * from '@/lib/index';

import { Index } from '@/lib/index';
import {
  type Branch,
  BranchDescriptor,
  type BranchDescriptorInput,
  type BranchFilter,
  type Database,
  DatabaseDescriptor,
  type DatabaseDescriptorInput,
  type DatabaseFilter,
  EngineStartEvent,
  EngineStopEvent,
  type ErrorEvent,
  EventEmitter,
  type EventMap,
  type Logger,
  Operation,
  type Resource,
  type ResourceFilter,
  SQLITE_FIXTURE,
  type Snapshot,
  SnapshotDescriptor,
  type SnapshotDescriptorInput,
  type SnapshotFilter,
  type Storage,
  type Trace,
  serializeError,
} from '@sqlite-engine/sdk';

export type EngineConfig = {
  /**
   * `Storage` instance to use for persisting binary contents and other state.
   *
   * @example ```
   * new Engine({
   *   storage: new MemoryStorage(),
   * });
   * ```
   *
   * @example ```
   * new Engine({
   *   storage: ({ events }) => new MemoryStorage({ events }),
   * });
   * ```
   */
  storage: Storage | ((params: { events: EventEmitter<EventMap> }) => Storage);

  /**
   * Identifier for the `Engine` instance. Primarily used for logging.
   *
   * @default crypto.randomUUID()
   */
  id?: string | null | undefined;

  /**
   * `Logger` instance to use for logging.
   *
   * @default null
   */
  logger?: Logger | null | undefined;

  /**
   * Whether or not to enable Storage indexing.
   *
   * If enabled, a special Index Database will be created and kept up-to-date
   * with the contents of the configured `Storage` instance.
   *
   * This allows for efficient querying of the contents of the `Storage`
   * instance without having to read from the underlying storage medium.
   *
   * @default false
   */
  index?: boolean | null | undefined;

  /**
   * `EventEmitter` instance to use for emitting events.
   *
   * @default null
   */
  events?: EventEmitter<EventMap> | null | undefined;

  /**
   * Error handler to invoke with any errors which might occur during
   * background tasks.
   *
   * @default null
   */
  onError?: ((event: ErrorEvent) => void) | null | undefined;
};

export class Engine {
  public static readonly name = 'engine';

  /**
   * Unique identifier for the `Engine` instance.
   *
   * Used primarily for communication and logging.
   */
  public readonly id: string;

  /**
   * `Logger` instance the `Engine` instance uses for logging.
   *
   * Optional.
   */
  public readonly logger: Logger | null;

  /**
   * `Storage` implementation the `Engine` instance manages.
   */
  public readonly storage: Storage;

  /**
   * `EventEmitter` instance internal events are emitted through.
   */
  public readonly events: EventEmitter<EventMap>;

  /**
   * `Index` instance that, if configured, is used to accelerate listing
   * and metadata operations.
   *
   * Optional.
   */
  public readonly index: Index | null;

  /**
   * If currently starting, the Promise resolving when the `Engine` instance
   * has started.
   */
  public starting: Promise<Engine> | null;

  /**
   * If currently stopping, the Promise resolving when the `Engine` instance
   * has stopped.
   */
  public stopping: Promise<Engine> | null;

  constructor(config: EngineConfig) {
    this.id = config.id ?? crypto.randomUUID();
    this.logger = config.logger ?? null;
    this.events = config.events ?? new EventEmitter<EventMap>();
    this.starting = null;
    this.stopping = null;

    this.storage =
      typeof config.storage === 'function'
        ? config.storage({ events: this.events })
        : config.storage;

    this.index = config.index
      ? new Index({
          storage: this.storage,
          events: this.events,
          logger: this.logger,
          onError: config.onError,
        })
      : null;

    this.start();
  }

  /**
   * Starts the `Engine` instance.
   *
   * This method is automatically called by the `Engine` constructor. It
   * initializes and starts all configured components in the correct order.
   *
   * To prevent race conditions, repeated calls to this method return the same
   * Promise, ensuring the `Engine` is started only once.
   *
   * @param opts Options for starting the `Engine` instance.
   *
   * @returns Promise resolving the `Engine` instance once it has started.
   */
  public readonly start = (opts?: {
    trace?: Trace | null | undefined;
  }): Promise<this> => {
    if (this.starting) return this.starting as ReturnType<typeof this.start>;

    // biome-ignore lint/suspicious/noAsyncPromiseExecutor: Convenience.
    const promise = new Promise<this>(async (resolve, reject) => {
      const trace = opts?.trace ?? crypto.randomUUID();
      const operation = new Operation({
        type: EngineStartEvent.type,
        trace,
      });

      try {
        // Start the `Storage` instance.
        await this.storage.start({ trace });

        // If configured, start the `Index` instance.
        await this.index?.start({ trace });

        this.logger?.info(
          `[${Engine.name}] [${operation.duration.toFixed(2)}ms] instance started`,
          {
            labels: {
              component_name: Engine.name,
            },
            metadata: {
              trace_id: trace,
              ...operation.labels,
            },
          },
        );

        this.events.emit(
          EngineStartEvent.type,
          new EngineStartEvent({
            trace,
          }),
        );

        resolve(this);
      } catch (err) {
        const error = err instanceof Error ? err : new Error(String(err));

        this.logger?.error(
          `[${Engine.name}] [${operation.duration.toFixed(2)}ms] error starting instance: ${error.message}`,
          {
            labels: {
              component_name: Engine.name,
            },
            metadata: {
              trace_id: trace,
              ...operation.labels,
              error: JSON.stringify(serializeError(error)),
            },
          },
        );

        reject(err);
      } finally {
        this.starting = null;
      }
    });

    this.starting = promise;

    return promise;
  };

  /**
   * Stops the `Engine` instance.
   *
   * This method ensures that all pending operations are completed and all
   * components are stopped in the correct order, ensuring no state is lost.
   *
   * To prevent race conditions, repeated calls to this method return the same
   * Promise, ensuring the `Engine` is stopped only once.
   *
   * @param opts Options for stopping the `Engine` instance.
   *
   * @returns Promise resolving the `Engine` instance once it has stopped.
   */
  public readonly stop = (opts?: {
    trace?: Trace | null | undefined;
  }): Promise<this> => {
    if (this.stopping) return this.stopping as ReturnType<typeof this.stop>;

    // biome-ignore lint/suspicious/noAsyncPromiseExecutor: Negligible.
    const promise = new Promise<this>(async (resolve, reject) => {
      const trace = opts?.trace ?? crypto.randomUUID();
      const operation = new Operation({
        type: EngineStopEvent.type,
        trace,
      });

      try {
        // If configured, stop the `Index` instance.
        await this.index?.stop({ trace });

        // Stop the `Storage` instance.
        await this.storage.stop({ trace });

        this.logger?.info(
          `[${Engine.name}] [${operation.duration.toFixed(2)}ms] instance stopped`,
          {
            labels: {
              component_name: Engine.name,
            },
            metadata: {
              trace_id: trace,
              ...operation.labels,
            },
          },
        );

        this.events.emit(
          EngineStopEvent.type,
          new EngineStopEvent({
            trace,
          }),
        );

        resolve(this);
      } catch (err) {
        const error = err instanceof Error ? err : new Error(String(err));

        this.logger?.error(
          `[${Engine.name}] [${operation.duration.toFixed(2)}ms] error stopping instance: ${error.message}`,
          {
            labels: {
              component_name: Engine.name,
            },
            metadata: {
              trace_id: trace,
              ...operation.labels,
              error: JSON.stringify(serializeError(error)),
            },
          },
        );

        reject(err);
      } finally {
        this.stopping = null;
      }
    });

    this.stopping = promise;

    return promise;
  };

  /**
   * List all Resources matching the provided filter.
   *
   * @param filter Filter to apply to the listing operation.
   * @param opts Options for listing the Resources.
   *
   * @example ```
   * // List all Databases.
   * const databases = await engine.list({
   *   type: 'database',
   * });
   * ```
   *
   * @example ```
   * // List all Snapshots for a Database.
   * const snapshots = await engine.list({
   *   type: 'snapshot',
   *   database: {
   *     id: 'my-database',
   *   },
   * });
   * ```
   *
   * @example ```
   * // List all Branches for a Database.
   * const branches = await engine.list({
   *   type: 'branch',
   *   database: {
   *     id: 'my-database',
   *   },
   * });
   * ```
   *
   * @returns Promise resolving to an array of resources matching the filter.
   */
  public list(
    filter: DatabaseFilter,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<Array<DatabaseDescriptor>>;

  public list(
    filter: SnapshotFilter,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<Array<SnapshotDescriptor>>;

  public list(
    filter: BranchFilter,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<Array<BranchDescriptor>>;

  public list(
    filter: ResourceFilter,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<
    Array<DatabaseDescriptor> | Array<SnapshotDescriptor> | Array<BranchDescriptor>
  > {
    const trace = opts?.trace ?? crypto.randomUUID();

    return filter.type === 'snapshot'
      ? this.storage.list(filter, { trace })
      : filter.type === 'branch'
        ? this.storage.list(filter, { trace })
        : this.storage.list(filter, { trace });
  }

  /**
   * Create a new Resource.
   *
   * @param resource Details of the Resource to create.
   * @param opts Options for creating the Resource.
   *
   * @example ```
   * // Create a new Database.
   * const database = await engine.create({
   *   type: 'database',
   *   id: 'my-database',
   * });
   * ```
   *
   * @example ```
   * // Create a new Snapshot for a Database.
   * const snapshot = await engine.create({
   *   type: 'snapshot',
   *   id: 'my-snapshot',
   *   database: {
   *     id: 'my-database',
   *   },
   * });
   * ```
   *
   * @example ```
   * // Create a new Branch for a Database.
   * const branch = await engine.create({
   *   type: 'branch',
   *   id: 'my-branch',
   *   database: {
   *     id: 'my-database',
   *   },
   * });
   * ```
   *
   * @returns Promise resolving to the created Resource.
   */
  public create(
    resource: DatabaseDescriptorInput & { type: 'database' },
    opts?: {
      contents?: Uint8Array | null | undefined;
      trace?: Trace | null | undefined;
    },
  ): Promise<Database>;

  public create(
    resource: SnapshotDescriptorInput & { type: 'snapshot' },
    opts?: {
      contents?: Uint8Array | null | undefined;
      trace?: Trace | null | undefined;
    },
  ): Promise<Snapshot>;

  public create(
    resource: BranchDescriptorInput & { type: 'branch' },
    opts?: {
      contents?: Uint8Array | null | undefined;
      trace?: Trace | null | undefined;
    },
  ): Promise<Branch>;

  public create(
    resource:
      | (DatabaseDescriptorInput & { type: 'database' })
      | (SnapshotDescriptorInput & { type: 'snapshot' })
      | (BranchDescriptorInput & { type: 'branch' }),
    opts?: {
      contents?: Uint8Array | null | undefined;
      trace?: Trace | null | undefined;
    },
  ): Promise<Database | Snapshot | Branch> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const contents = opts?.contents ?? SQLITE_FIXTURE;

    const descriptor =
      resource.type === 'database'
        ? new DatabaseDescriptor(resource)
        : resource.type === 'snapshot'
          ? new SnapshotDescriptor(resource)
          : new BranchDescriptor(resource);

    return this.storage.create(descriptor as DatabaseDescriptor, contents, { trace });
  }

  /**
   * Check if a Resource exists.
   *
   * @param resource Details of the Resource to check.
   * @param opts Options for checking the Resource.
   *
   * @example ```
   * // Check if a Database exists.
   * const exists = await engine.has({
   *   type: 'database',
   *   id: 'my-database',
   * });
   * ```
   *
   * @example ```
   * // Check if a Snapshot exists.
   * const exists = await engine.has({
   *   type: 'snapshot',
   *   id: 'my-snapshot',
   *   database: {
   *     id: 'my-database',
   *   },
   * });
   *
   * @example ```
   * // Check if a Branch exists.
   * const exists = await engine.has({
   *   type: 'branch',
   *   id: 'my-branch',
   *   database: {
   *     id: 'my-database',
   *   },
   * });
   * ```
   *
   * @returns Promise resolving a boolean indicating whether the Resource exists.
   */
  public has(
    resource:
      | (DatabaseDescriptorInput & { type: 'database' })
      | (SnapshotDescriptorInput & { type: 'snapshot' })
      | (BranchDescriptorInput & { type: 'branch' }),
    opts?: { trace?: Trace | null | undefined },
  ): Promise<boolean> {
    const trace = opts?.trace ?? crypto.randomUUID();

    const descriptor =
      resource.type === 'database'
        ? new DatabaseDescriptor(resource)
        : resource.type === 'snapshot'
          ? new SnapshotDescriptor(resource)
          : new BranchDescriptor(resource);

    return this.storage.has(descriptor, { trace });
  }

  /**
   * Get an instance of a Resource.
   *
   * @param resource Details of the Resource to get.
   * @param opts Options for getting the Resource.
   *
   * @example ```
   * // Get a Database.
   * const database = await engine.get({
   *   type: 'database',
   *   id: 'my-database',
   * });
   * ```
   *
   * @example ```
   * // Get a Snapshot.
   * const snapshot = await engine.get({
   *   type: 'snapshot',
   *   id: 'my-snapshot',
   *   database: {
   *     id: 'my-database',
   *   },
   * });
   *
   * @example ```
   * // Get a Branch.
   * const branch = await engine.get({
   *   type: 'branch',
   *   id: 'my-branch',
   *   database: {
   *     id: 'my-database',
   *   },
   * });
   * ```
   *
   * @returns Promise resolving to the requested Resource.
   */
  public get(
    resource: DatabaseDescriptorInput & { type: 'database' },
    opts?: { trace?: Trace | null | undefined },
  ): Promise<Database>;

  public get(
    resource: SnapshotDescriptorInput & { type: 'snapshot' },
    opts?: { trace?: Trace | null | undefined },
  ): Promise<Snapshot>;

  public get(
    resource: BranchDescriptorInput & { type: 'branch' },
    opts?: { trace?: Trace | null | undefined },
  ): Promise<Branch>;

  public get(
    resource:
      | (DatabaseDescriptorInput & { type: 'database' })
      | (SnapshotDescriptorInput & { type: 'snapshot' })
      | (BranchDescriptorInput & { type: 'branch' }),
    opts?: { trace?: Trace | null | undefined },
  ): Promise<Resource> {
    const trace = opts?.trace ?? crypto.randomUUID();

    const descriptor =
      resource.type === 'database'
        ? new DatabaseDescriptor(resource)
        : resource.type === 'snapshot'
          ? new SnapshotDescriptor(resource)
          : new BranchDescriptor(resource);

    return this.storage.get(descriptor as DatabaseDescriptor, { trace });
  }

  /**
   * Free all references to a Resource, allowing it to be garbage collected.
   *
   * @param resource Details of the Resource to free.
   * @param opts Options for freeing the Resource.
   *
   * @example ```
   * // Free a Database.
   * await engine.free({
   *   type: 'database',
   *   id: 'my-database',
   * });
   * ```
   *
   * @example ```
   * // Free a Snapshot.
   * await engine.free({
   *   type: 'snapshot',
   *   id: 'my-snapshot',
   *   database: {
   *     id: 'my-database',
   *   },
   * });
   * ```
   *
   * @example ```
   * // Free a Branch.
   * await engine.free({
   *   type: 'branch',
   *   id: 'my-branch',
   *   database: {
   *     id: 'my-database',
   *   },
   * });
   * ```
   *
   * @returns Promise resolving once the Resource has been freed.
   */
  public free(
    resource:
      | (DatabaseDescriptorInput & { type: 'database' })
      | (SnapshotDescriptorInput & { type: 'snapshot' })
      | (BranchDescriptorInput & { type: 'branch' }),
    opts?: { trace?: Trace | null | undefined },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();

    const descriptor =
      resource.type === 'database'
        ? new DatabaseDescriptor(resource)
        : resource.type === 'snapshot'
          ? new SnapshotDescriptor(resource)
          : new BranchDescriptor(resource);

    return this.storage.free(descriptor, { trace });
  }

  /**
   * Delete a Resource.
   *
   * @param resource Details of the Resource to delete.
   * @param opts Options for deleting the Resource.
   *
   * @example ```
   * // Delete a Database.
   * await engine.delete({
   *   type: 'database',
   *   id: 'my-database',
   * });
   * ```
   *
   * @example ```
   * // Delete a Snapshot.
   * await engine.delete({
   *   type: 'snapshot',
   *   id: 'my-snapshot',
   *   database: {
   *     id: 'my-database',
   *   },
   * });
   * ```
   *
   * @example ```
   * // Delete a Branch.
   * await engine.delete({
   *   type: 'branch',
   *   id: 'my-branch',
   *   database: {
   *     id: 'my-database',
   *   },
   * });
   * ```
   *
   * @returns Promise resolving once the Resource has been deleted.
   */
  public delete(
    resource:
      | (DatabaseDescriptorInput & { type: 'database' })
      | (SnapshotDescriptorInput & { type: 'snapshot' })
      | (BranchDescriptorInput & { type: 'branch' }),
    opts?: { trace?: Trace | null | undefined },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();

    const descriptor =
      resource.type === 'database'
        ? new DatabaseDescriptor(resource)
        : resource.type === 'snapshot'
          ? new SnapshotDescriptor(resource)
          : new BranchDescriptor(resource);

    return this.storage.delete(descriptor, { trace });
  }

  public snapshot(
    target: SnapshotDescriptorInput,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();

    const descriptor = new SnapshotDescriptor(target);

    return this.storage.snapshot(descriptor.database, descriptor, { trace });
  }

  public restore(
    source: SnapshotDescriptorInput,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();

    const descriptor = new SnapshotDescriptor(source);

    return this.storage.restore(descriptor, descriptor.database, { trace });
  }

  public branch(
    target: BranchDescriptorInput,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();

    const descriptor = new BranchDescriptor(target);

    return this.storage.branch(descriptor.database, descriptor, { trace });
  }

  public merge(
    source: BranchDescriptorInput,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();

    const descriptor = new BranchDescriptor(source);

    return this.storage.merge(descriptor, descriptor.database, { trace });
  }
}
