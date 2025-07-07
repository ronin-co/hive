export * from '@/lib/index';

import {
  type Database,
  EngineStartEvent,
  EngineStopEvent,
  type ErrorEvent,
  EventEmitter,
  type EventMap,
  type Logger,
  Operation,
  Selector,
  type SelectorInput,
  SQLITE_FIXTURE,
  type Storage,
  serializeError,
  type Trace,
} from '@sqlite-engine/sdk';
import { formatDuration } from '@sqlite-engine/sdk/format';
import { Index } from '@/lib/index';

export { Selector, type SelectorInput } from '@sqlite-engine/sdk';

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
          `[${Engine.name}] [${formatDuration(operation.duration)}] instance started`,
          {
            labels: {
              component_name: Engine.name,
            },
            metadata: {
              trace_id: trace,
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
          `[${Engine.name}] [${formatDuration(operation.duration)}] error starting instance: ${error.message}`,
          {
            labels: {
              component_name: Engine.name,
            },
            metadata: {
              trace_id: trace,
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
  public readonly stop = (opts?: { trace?: Trace | null | undefined }): Promise<this> => {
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
          `[${Engine.name}] [${formatDuration(operation.duration)}] instance stopped`,
          {
            labels: {
              component_name: Engine.name,
            },
            metadata: {
              trace_id: trace,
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
          `[${Engine.name}] [${formatDuration(operation.duration)}] error stopping instance: ${error.message}`,
          {
            labels: {
              component_name: Engine.name,
            },
            metadata: {
              trace_id: trace,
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
   * @param opts Options for listing the Resources.
   *
   * @example ```
   * // List all top-level Resources.
   * const resources = await engine.list();
   * ```
   *
   * @example ```
   * // List all child Resources of a specific Resource.
   * const children = await engine.list({
   *   parent: {
   *     type: 'database',
   *     id: 'my-db',
   *   },
   * });
   * ```
   *
   * @returns Promise resolving an Array of Selectors.
   */
  public list(opts?: {
    parent?: Selector<'namespace' | 'database'> | null | undefined;
    trace?: Trace | null | undefined;
  }): Promise<Array<Selector>> {
    const trace = opts?.trace ?? crypto.randomUUID();

    return this.storage.list({ parent: opts?.parent, trace });
  }

  /**
   * Create a new Resource.
   *
   * @param resource Details of the Resource to create.
   * @param opts Options for creating the Resource.
   *
   * @example ```
   * // Create a new Resource.
   * await engine.create({
   *   type: 'database',
   *   id: 'my-database', // Optional.
   *   contents: new Uint8Array(), // Optional.
   * });
   * ```
   *
   * @returns Promise resolving to the created Resource.
   */
  public create(
    resource: Selector | SelectorInput,
    opts?: {
      contents?:
        | Selector<'database' | 'snapshot' | 'branch'>
        | SelectorInput
        | Uint8Array
        | null
        | undefined;
      trace?: Trace | null | undefined;
    },
  ): Promise<Database> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const contents = opts?.contents
      ? opts.contents instanceof Selector || opts.contents instanceof Uint8Array
        ? opts.contents
        : (new Selector(opts.contents) as Selector<'database' | 'snapshot' | 'branch'>)
      : SQLITE_FIXTURE;

    const selector = resource instanceof Selector ? resource : new Selector(resource);

    return this.storage.create(selector, {
      contents,
      trace,
    });
  }

  /**
   * Check if a Resource exists.
   *
   * @param resource Details of the Resource to check.
   * @param opts Options for checking the Resource.
   *
   * @example ```
   * // Check if a Resource exists.
   * const exists = await engine.has({
   *   type: 'database',
   *   id: 'my-database',
   * });
   * ```
   *
   * @returns Promise resolving a boolean indicating whether the Resource exists.
   */
  public has(
    resource: Selector | SelectorInput,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<boolean> {
    const trace = opts?.trace ?? crypto.randomUUID();

    const selector = resource instanceof Selector ? resource : new Selector(resource);

    return this.storage.has(selector, { trace });
  }

  /**
   * Get a Resource.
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
   * @returns Promise resolving to the requested Resource.
   */
  public get(
    resource: Selector | SelectorInput,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<Database> {
    const trace = opts?.trace ?? crypto.randomUUID();

    const selector = resource instanceof Selector ? resource : new Selector(resource);

    return this.storage.get(selector, { trace });
  }

  /**
   * Free a Resource.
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
   * @returns Promise resolving once the Resource has been freed.
   */
  public free(
    resource: Selector | SelectorInput,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();

    const selector = resource instanceof Selector ? resource : new Selector(resource);

    return this.storage.free(selector, { trace });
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
   * @returns Promise resolving once the Resource has been deleted.
   */
  public delete(
    resource: Selector | SelectorInput,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();

    const selector = resource instanceof Selector ? resource : new Selector(resource);

    return this.storage.delete(selector, { trace });
  }
}
