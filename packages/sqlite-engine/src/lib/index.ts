import {
  type Database,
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
  Selector,
  SQLITE_FIXTURE,
  type Storage,
  StorageCreateEvent,
  StorageDeleteEvent,
  serializeError,
  type Trace,
} from '@sqlite-engine/sdk';
import { formatDuration } from '@sqlite-engine/sdk/format';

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
   * Database instance to use.
   */
  private db: Database | null = null;

  /**
   * Queue of Resources that need to have their child Resources indexed.
   */
  private readonly queue: Array<Selector> = [];

  /**
   * Whether the Index is currently indexing.
   */
  public indexing: Promise<this> | null = null;

  private readonly selector: Selector;

  constructor(config: IndexConfig) {
    this.storage = config.storage;
    this.events = config.events;
    this.logger = config.logger ?? null;
    this.onError = config.onError ?? null;
    this.selector = new Selector({
      type: 'database',
      id: INDEX_DB_NAME,
    });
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
      // If the initial indexing is still in progress, wait for it to complete.
      if (this.indexing) await this.indexing;

      // Add the created Resource to the Index.
      await this.db?.query({
        statements: [],
        trace: event.trace,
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
            resource_key: event.resource.key,
          },
          metadata: {
            trace_id: event.trace,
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
        statements: [],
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
            resource_key: event.resource.key,
          },
          metadata: {
            trace_id: event.trace,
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

    // biome-ignore lint/suspicious/noAsyncPromiseExecutor: Convenience.
    this.indexing = new Promise(async (resolve, reject) => {
      try {
        if (!this.db)
          throw new Error('Please first start the Index by invoking `.start()`.');

        // List all top-level Resources.
        const resources = await this.storage.list({ parent: null, trace });

        // Insert indexed Resources into the Index.
        await this.db.query({
          statements: resources.map((resource) => ({
            sql: 'INSERT OR IGNORE INTO resources (key, id, type, parent) VALUES (?, ?, ?, ?);',
            params: [
              resource.key,
              resource.id,
              resource.type,
              resource.parent?.key ?? null,
            ],
          })),
          trace,
        });

        // Add all listed Resources to the internal queue.
        for (const resource of resources)
          if (['namespace', 'database'].includes(resource.type))
            this.queue.push(resource);

        // Import child Resources for each Resource in batches.
        while (this.queue.length > 0) {
          const batch = this.queue.splice(0, 10);

          await Promise.all(
            batch.map((resource) => [
              this.storage
                .list({ parent: resource as Selector<'namespace' | 'database'>, trace })
                .then((children) => {
                  return this.db?.query({
                    statements: children.map(({ id }) => ({
                      sql: 'INSERT OR IGNORE INTO resources (key, id, type, parent) VALUES (?, ?, ?, ?);',
                      params: [
                        resource.key,
                        id,
                        resource.type,
                        resource.parent?.key ?? null,
                      ],
                    })),
                    trace,
                  });
                }),
            ]),
          );
        }

        this.logger?.info(
          `[${Index.name}] [${formatDuration(operation.duration)}] indexed ${resources.length} resources`,
          {
            labels: {
              component_name: Index.name,
            },
            metadata: {
              trace_id: trace,
              total_resources: resources.length.toString(),
            },
          },
        );

        this.events.emit(
          IndexCompleteEvent.type,
          new IndexCompleteEvent({
            trace,
            resources: resources.length,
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
      this.db = await this.storage.get(this.selector, { trace }).catch((err) => {
        if (err instanceof ResourceNotFoundError)
          return this.storage.create(this.selector, {
            contents: SQLITE_FIXTURE,
            trace,
          });

        throw err;
      });

      // Provision the Index Database.
      await this.db.query({
        statements: [
          'CREATE TABLE IF NOT EXISTS resources (key TEXT PRIMARY KEY, id TEXT, type TEXT, parent TEXT);',
        ],
        trace,
      });
    }

    this.index({ trace }).catch((err) => {
      const error = err instanceof Error ? err : new Error(String(err));

      this.logger?.error(
        `[${Index.name}] [${formatDuration(operation.duration)}] error during indexing: ${error.message}`,
        {
          labels: {
            component_name: Index.name,
          },
          metadata: {
            trace_id: trace,
            error: JSON.stringify(serializeError(error)),
          },
        },
      );
    });

    this.logger?.info(`[${Index.name}] [${formatDuration(operation.duration)}] started`, {
      labels: {
        component_name: Index.name,
      },
      metadata: {
        trace_id: trace,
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
      await this.storage.free(this.selector, { trace });
      this.db = null;
    }

    this.logger?.info(`[${Index.name}] [${formatDuration(operation.duration)}] stopped`, {
      labels: {
        component_name: Index.name,
      },
      metadata: {
        trace_id: trace,
      },
    });

    this.events.emit(IndexStopEvent.type, new IndexStopEvent({ trace }));

    return this;
  };
}
