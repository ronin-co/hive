import {
  BranchDescriptor,
  type Database,
  DatabaseDescriptor,
  ErrorEvent,
  type EventEmitter,
  type EventMap,
  INDEX_DB_NAME,
  IndexCompleteEvent,
  IndexStartEvent,
  IndexStopEvent,
  IndexUpdateEvent,
  type Logger,
  Operation,
  ResourceNotFoundError,
  SQLITE_FIXTURE,
  SnapshotDescriptor,
  type Storage,
  StorageCreateEvent,
  StorageDeleteEvent,
  type Trace,
  serializeError,
} from '@sqlite-engine/sdk';

export type IndexConfig = {
  /**
   * `Storage` instance to both index and use for persisting index state.
   */
  storage: Storage;

  /**
   * `EventEmitter` instance to use for emitting events.
   */
  events: EventEmitter<EventMap>;

  /**
   * `Logger` instance to use for logging.
   */
  logger?: Logger | null | undefined;

  /**
   * Error handler to invoke when an error occurs during indexing.
   */
  onError?: ((event: ErrorEvent) => void) | null | undefined;
};

export class Index {
  public static readonly name = 'index';

  /**
   * `Storage` instance to both index and use for persisting index state.
   */
  private readonly storage: Storage;

  /**
   * `EventEmitter` instance to use for emitting events.
   */
  private readonly events: EventEmitter<EventMap>;

  /**
   * `Logger` instance to use for logging.
   */
  private readonly logger: Logger | null;

  /**
   * Error handler to invoke when an error occurs during indexing.
   */
  private readonly onError: ((event: ErrorEvent) => void) | null;

  /**
   * `Database` instance to use for indexing.
   */
  private db: Database | null = null;

  /**
   * Queue containing an Array of `DatabaseDescriptor` instances that need to
   * have their Snapshots and Branches indexed.
   */
  private readonly queue: Array<DatabaseDescriptor> = [];

  /**
   * Whether the Index is currently indexing.
   */
  public indexing: Promise<this> | null = null;

  constructor(config: IndexConfig) {
    this.storage = config.storage;
    this.events = config.events;
    this.logger = config.logger ?? null;
    this.onError = config.onError ?? null;
  }

  /**
   * Internal method for handling the creation of a Resource in the configured
   * `Storage` instance.
   *
   * @param event `StorageCreateEvent` instance emitted when a Resource was
   * created in the configured `Storage` instance.
   */
  private readonly handleCreate = async (event: StorageCreateEvent): Promise<void> => {
    try {
      // If the Index is still indexing, wait for that to complete.
      if (this.indexing) await this.indexing;

      // Add the created Resource to the Index.
      await this.db?.query({
        statements: [
          event.resource instanceof SnapshotDescriptor
            ? {
                statement: 'INSERT INTO snapshots (id, database_id) VALUES (?, ?);',
                params: [event.resource.id, event.resource.database.id],
              }
            : event.resource instanceof BranchDescriptor
              ? {
                  statement: 'INSERT INTO branches (id, database_id) VALUES (?, ?);',
                  params: [event.resource.id, event.resource.database.id],
                }
              : {
                  statement: 'INSERT INTO databases (id) VALUES (?);',
                  params: [event.resource.id],
                },
        ],
        transaction: 'DEFERRED',
        raw: false,
      });

      this.events.emit(
        IndexUpdateEvent.type,
        new IndexUpdateEvent({
          trace: event.trace,
          resources: 1,
        }),
      );
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));

      this.logger?.error(
        `[${Index.name}] error adding created resource to index: ${error.message}`,
        {
          labels: {
            component_name: Index.name,
          },
          metadata: {
            trace_id: event.trace,
            ...event.resource.labels,
            error: JSON.stringify(serializeError(error)),
          },
        },
      );

      // Invoke the configured error handler.
      if (this.onError)
        this.onError(
          new ErrorEvent({
            error,
            trace: event.trace,
          }),
        );
    }
  };

  /**
   * Internal method for handling the deletion of a Resource from the configured
   * `Storage` instance.
   *
   * @param event `StorageDeleteEvent` instance emitted when a Resource was
   * deleted from the configured `Storage` instance.
   */
  private readonly handleDelete = async (event: StorageDeleteEvent): Promise<void> => {
    try {
      // If the Index is still indexing, wait for it to complete.
      if (this.indexing) await this.indexing;

      // Remove the deleted Resource from the Index.
      await this.db?.query({
        statements: [
          event.resource.type === 'snapshot'
            ? {
                statement: 'DELETE FROM snapshots WHERE id = ? AND database_id = ?;',
                params: [event.resource.id, event.resource.database.id],
              }
            : event.resource.type === 'branch'
              ? {
                  statement: 'DELETE FROM branches WHERE id = ? AND database_id = ?;',
                  params: [event.resource.id, event.resource.database.id],
                }
              : {
                  statement: 'DELETE FROM databases WHERE id = ?;',
                  params: [event.resource.id],
                },
        ],
        transaction: 'DEFERRED',
        raw: false,
      });

      this.events.emit(
        IndexUpdateEvent.type,
        new IndexUpdateEvent({
          trace: event.trace,
          resources: 1,
        }),
      );
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));

      this.logger?.error(
        `[${Index.name}] error removing deleted resource from index: ${error.message}`,
        {
          labels: {
            component_name: Index.name,
          },
          metadata: {
            trace_id: event.trace,
            ...event.resource.labels,
            error: JSON.stringify(serializeError(error)),
          },
        },
      );

      // Invoke the configured error handler.
      if (this.onError)
        this.onError(
          new ErrorEvent({
            error,
            trace: event.trace,
          }),
        );
    }
  };

  /**
   * Index the contents of the configured `Storage` instance.
   *
   * This method is invoked by the `Index.start()` method, which is itself
   * invoked by the `Engine` instance when it is started.
   *
   * @example ```
   * const index = new Index({
   *   storage: new S3Storage({ ... }),
   *   events: new EventEmitter(),
   * });
   *
   * // Manually index the contents of the `Storage` instance.
   * await index.index();
   * ```
   *
   * @param opts Options for indexing the contents of the `Storage` instance.
   *
   * @returns Promise resolving when the `Index` instance has finished indexing.
   */
  public readonly index = (opts?: {
    trace?: Trace | null | undefined;
  }): Promise<this> => {
    if (this.indexing) return this.indexing;

    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const total = {
      databases: 0,
      snapshots: 0,
      branches: 0,
    };

    // biome-ignore lint/suspicious/noAsyncPromiseExecutor: Convenience.
    this.indexing = new Promise(async (resolve, reject) => {
      try {
        if (!this.db)
          throw new Error('Please first start the Index by invoking `Index.start()`.');

        // List all Databases.
        const databases = await this.storage.list(
          {
            type: 'database',
          },
          { trace },
        );

        total.databases = databases.length;

        // Insert indexed Databases into the Index.
        await this.db.query({
          statements: databases.map(({ id }) => ({
            statement: 'INSERT OR IGNORE INTO databases (id) VALUES (?);',
            params: [id],
          })),
          transaction: 'DEFERRED',
          raw: false,
          trace,
        });

        // Add all listed Databases to the internal queue.
        for (const database of databases)
          if (database instanceof DatabaseDescriptor) this.queue.push(database);

        // Import Snapshots and Branches for each Database in batches.
        while (this.queue.length > 0) {
          const batch = this.queue.splice(0, 10);

          await Promise.all(
            batch.map((database) => [
              this.storage
                .list(
                  {
                    type: 'snapshot',
                    database: {
                      id: database.id,
                    },
                  },
                  { trace },
                )
                .then((snapshots) => {
                  total.snapshots += snapshots.length;

                  return this.db?.query({
                    statements: snapshots.map(({ id }) => ({
                      statement:
                        'INSERT OR IGNORE INTO snapshots (id, database_id) VALUES (?, ?);',
                      params: [id, database.id],
                    })),
                    transaction: 'DEFERRED',
                    raw: false,
                  });
                }),
              this.storage
                .list(
                  {
                    type: 'branch',
                    database: {
                      id: database.id,
                    },
                  },
                  { trace },
                )
                .then((branches) => {
                  total.branches += branches.length;

                  return this.db?.query({
                    statements: branches.map(({ id }) => ({
                      statement:
                        'INSERT OR IGNORE INTO branches (id, database_id) VALUES (?, ?);',
                      params: [id, database.id],
                    })),
                    transaction: 'DEFERRED',
                    raw: false,
                  });
                }),
            ]),
          );
        }

        this.logger?.info(
          `[${Index.name}] [${operation.duration.toFixed(2)}ms] indexed ${total.databases} databases, ${total.snapshots} snapshots and ${total.branches} branches`,
          {
            labels: {
              component_name: Index.name,
            },
            metadata: {
              trace_id: trace,
              ...operation.labels,
              total_databases: total.databases.toString(),
              total_snapshots: total.snapshots.toString(),
              total_branches: total.branches.toString(),
            },
          },
        );

        this.events.emit(
          IndexCompleteEvent.type,
          new IndexCompleteEvent({
            trace,
            resources: total.databases + total.snapshots + total.branches,
          }),
        );

        resolve(this);
      } catch (err) {
        reject(err);
      } finally {
        this.indexing = null;
      }
    });

    return this.indexing;
  };

  /**
   * Start the `Index` instance, beginning the process of indexing Resources.
   *
   * This method is invoked by the `Engine` instance when it is started.
   *
   * @param opts Options for starting the `Index` instance.
   *
   * @example ```
   * const index = new Index({
   *   storage: new MemoryStorage(),
   *   events: new EventEmitter(),
   * });
   *
   * // Manually start the `Index` instance.
   * await index.start();
   * ```
   *
   * @returns Promise resolving with the `Index` instance once it has finished
   * indexing.
   */
  public readonly start = async (opts?: {
    trace?: Trace | null | undefined;
  }): Promise<this> => {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    this.events.on(StorageCreateEvent.type, this.handleCreate);
    this.events.on(StorageDeleteEvent.type, this.handleDelete);

    // If no Index Database is initialized, initialize it.
    if (!this.db) {
      const descriptor = new DatabaseDescriptor({
        id: INDEX_DB_NAME,
      });

      this.db = await this.storage.get(descriptor, { trace }).catch((err) => {
        if (err instanceof ResourceNotFoundError)
          return this.storage.create(descriptor, SQLITE_FIXTURE, { trace });

        throw err;
      });

      // Provision the Index Database.
      await this.db.query({
        statements: [
          'CREATE TABLE IF NOT EXISTS databases (id TEXT PRIMARY KEY);',
          'CREATE TABLE IF NOT EXISTS snapshots (id TEXT PRIMARY KEY, database_id TEXT);',
          'CREATE TABLE IF NOT EXISTS branches (id TEXT PRIMARY KEY, database_id TEXT);',
        ],
        transaction: 'DEFERRED',
        raw: false,
        trace,
      });
    }

    this.index({ trace }).catch((err) => {
      const error = err instanceof Error ? err : new Error(String(err));

      this.logger?.error(
        `[${Index.name}] [${operation.duration.toFixed(2)}ms] error during indexing: ${error.message}`,
        {
          labels: {
            component_name: Index.name,
          },
          metadata: {
            trace_id: trace,
            ...operation.labels,
            error: JSON.stringify(serializeError(error)),
          },
        },
      );
    });

    this.logger?.info(`[${Index.name}] [${operation.duration.toFixed(2)}ms] started`, {
      labels: {
        component_name: Index.name,
      },
      metadata: {
        trace_id: trace,
        ...operation.labels,
      },
    });

    this.events.emit(IndexStartEvent.type, new IndexStartEvent({ trace }));

    return this;
  };

  /**
   * Stop the `Index` instance, freeing up allocated resources.
   *
   * This method is invoked by the `Engine` instance when it is stopped.
   *
   * @param opts Options for stopping the `Index` instance.
   *
   * @example ```
   * const index = new Index({
   *   storage: new MemoryStorage(),
   *   events: new EventEmitter(),
   * });
   *
   * // Manually stop the `Index` instance.
   * await index.stop();
   * ```
   *
   * @returns Promise resolving with the `Index` instance once it has stopped.
   */
  public readonly stop = async (opts?: {
    trace?: Trace | null | undefined;
  }): Promise<this> => {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    this.events.off(StorageCreateEvent.type, this.handleCreate);
    this.events.off(StorageDeleteEvent.type, this.handleDelete);

    if (this.db) {
      await this.storage.free(new DatabaseDescriptor({ id: INDEX_DB_NAME }), { trace });
      this.db = null;
    }

    this.logger?.info(`[${Index.name}] [${operation.duration.toFixed(2)}ms] stopped`, {
      labels: {
        component_name: Index.name,
      },
      metadata: {
        trace_id: trace,
        ...operation.labels,
      },
    });

    this.events.emit(IndexStopEvent.type, new IndexStopEvent({ trace }));

    return this;
  };
}
