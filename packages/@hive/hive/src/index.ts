import type { Database, DatabaseMetadata } from '@hive/sdk/database';
import type { Driver } from '@hive/sdk/driver';
import { serializeError } from '@hive/sdk/errors';
import {
  EventEmitter,
  type EventMap,
  InstanceStartEvent,
  InstanceStopEvent,
  type UnexpectedErrorEvent,
} from '@hive/sdk/events';
import { formatDuration } from '@hive/sdk/format';
import type { Logger } from '@hive/sdk/logger';
import type { NamespaceMetadata } from '@hive/sdk/namespace';
import { Operation, type Trace } from '@hive/sdk/operation';
import {
  type InstanceFor,
  type MetadataFor,
  Selector,
  type SelectorInput,
} from '@hive/sdk/selector';
import { SQLITE_FIXTURE } from '@hive/sdk/sqlite';
import type { CreateResourceOptions, Storage } from '@hive/sdk/storage';
import type {
  RowObject,
  RowValues,
  Statement,
  Transaction,
  TransactionInput,
  TransactionResult,
} from '@hive/sdk/transaction';

export type HiveDependencies<S extends Storage = Storage> = {
  /**
   * Reference to the `Hive` instance.
   */
  id: Hive['id'];

  /**
   * Reference to the `Logger` instance configured on the `Hive` instance.
   */
  logger: Hive['logger'];

  /**
   * Reference to the `EventEmitter` instance configured on the `Hive` instance.
   */
  events: Hive['events'];

  /**
   * Reference to the `Storage` instance configured on the `Hive` instance.
   */
  storage: S;

  /**
   * Reference to the `onError` handler configured on the `Hive` instance.
   */
  onError: Hive['onError'];
};

export type HiveConfig<S extends Storage = Storage> = {
  /**
   * Unique instance identifier, primarily used during logging.
   *
   * @default crypto.randomUUID()
   */
  id?: string | null | undefined;

  /**
   * Driver instance wrapping a runtime-specific implementation of SQLite.
   *
   * The Driver will be provided to the Storage instance during initialization.
   *
   * @default null
   */
  driver?: Driver | null | undefined;

  /**
   * Storage instance to use for persisting state.
   *
   * @example ```
   * new Hive({
   *   driver: new BunDriver(),
   *   storage: new MemoryStorage(),
   * });
   * ```
   *
   * @example ```
   * new Hive({
   *   driver: new BunDriver(),
   *   storage: new DiskStorage({ dir: '.state/' }),
   * });
   * ```
   *
   * @example ```
   * new Hive({
   *   driver: new BunDriver(),
   *   storage: new S3Storage({
   *     dir: '.state/',
   *     s3: {
   *       host: 'https://s3.acme.co/state',
   *       bucket: 'state',
   *       accessKeyId: 'my-access-key-id',
   *       secretAccessKey: 'my-secret-access-key',
   *     },
   *   }),
   * });
   * ```
   */
  storage: S;

  /**
   * Logger instance to use for logging.
   *
   * The Logger will be provided to the Storage instance during initialization.
   *
   * @default null
   */
  logger?: Logger | null | undefined;

  /**
   * EventEmitter instance to use for emitting events.
   *
   * The EventEmitter will be provided to the Storage instance
   * during initialization.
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
  onError?: ((event: UnexpectedErrorEvent) => void) | null | undefined;
};

export class Hive<S extends Storage = Storage> {
  public static readonly name = 'hive';

  /**
   * Unique identifier for the `Hive` instance.
   *
   * Used primarily for communication and logging.
   */
  public readonly id: string;

  /**
   * Driver instance wrapping a runtime-specific implementation of SQLite.
   */
  public readonly driver: Driver | null;

  /**
   * Storage implementation the `Hive` instance manages.
   */
  public readonly storage: S;

  /**
   * EventEmitter instance internal events are emitted through.
   */
  public readonly events: EventEmitter<EventMap>;

  /**
   * Logger instance the `Hive` instance uses for logging.
   */
  public readonly logger: Logger | null;

  /**
   * Error handler invoked when an error occurs.
   */
  public readonly onError: (event: UnexpectedErrorEvent) => void;

  /**
   * If currently starting, the Promise resolving when the Hive instance
   * has started.
   */
  public starting: Promise<this> | null;

  /**
   * If currently stopping, the Promise resolving when the Hive instance
   * has stopped.
   */
  public stopping: Promise<this> | null;

  constructor(config: HiveConfig<S>) {
    this.id = config.id ?? crypto.randomUUID();

    this.driver = config.driver ?? null;
    this.storage = config.storage;
    this.events = config.events ?? new EventEmitter<EventMap>();
    this.logger = config.logger ?? null;
    this.onError = config.onError ?? (() => {});

    this.starting = null;
    this.stopping = null;

    this.start();
  }

  /**
   * Starts the `Hive` instance.
   *
   * This method is automatically called by the `Hive` constructor. It
   * initializes and starts all configured components in the correct order.
   *
   * To prevent race conditions, repeated calls to this method return the same
   * Promise, ensuring the `Hive` is started only once.
   *
   * @param opts Options for starting the `Hive` instance.
   *
   * @returns Promise resolving the `Hive` instance once it has started.
   */
  public readonly start = (opts?: {
    trace?: Trace | null | undefined;
  }): Promise<this> => {
    if (this.starting) return this.starting as ReturnType<typeof this.start>;

    // biome-ignore lint/suspicious/noAsyncPromiseExecutor: Convenience.
    const promise = new Promise<this>(async (resolve, reject) => {
      const operation = new Operation({
        type: InstanceStartEvent.type,
        trace: opts?.trace ?? crypto.randomUUID(),
      });

      try {
        // Start the `Driver` instance.
        await this.driver?.start({
          logger: this.logger,
          onError: this.onError,
          trace: operation.trace,
        });

        // Start the `Storage` instance.
        await this.storage.start({
          driver: this.driver,
          events: this.events,
          logger: this.logger,
          onError: this.onError,
          trace: operation.trace,
        });

        this.logger?.info('initialized instance', {
          module: Hive.name,
          trace: operation.trace,
          dur: formatDuration(operation.duration),
        });

        this.events.emit(
          InstanceStartEvent.type,
          new InstanceStartEvent({
            trace: operation.trace,
          }),
        );

        resolve(this);
      } catch (err) {
        const error = err instanceof Error ? err : new Error(String(err));

        this.logger?.error(`error initializing instance (${error.message})`, {
          module: Hive.name,
          trace: operation.trace,
          dur: formatDuration(operation.duration),
          err: JSON.stringify(serializeError(error)),
        });

        reject(err);
      } finally {
        this.starting = null;
      }
    });

    this.starting = promise;

    return promise;
  };

  /**
   * Stops the `Hive` instance.
   *
   * This method ensures that all pending operations are completed and all
   * components are stopped in the correct order, ensuring no state is lost.
   *
   * To prevent race conditions, repeated calls to this method return the same
   * Promise, ensuring the `Hive` is stopped only once.
   *
   * @param opts Options for stopping the `Hive` instance.
   *
   * @returns Promise resolving the `Hive` instance once it has stopped.
   */
  public readonly stop = (opts?: { trace?: Trace | null | undefined }): Promise<this> => {
    if (this.stopping) return this.stopping as ReturnType<typeof this.stop>;

    // biome-ignore lint/suspicious/noAsyncPromiseExecutor: Negligible.
    const promise = new Promise<this>(async (resolve, reject) => {
      const trace = opts?.trace ?? crypto.randomUUID();
      const operation = new Operation({
        type: InstanceStopEvent.type,
        trace,
      });

      try {
        // Stop the `Storage` instance.
        await this.storage.stop({ trace });

        this.logger?.info('closed instance', {
          module: Hive.name,
          trace: trace,
          dur: formatDuration(operation.duration),
        });

        this.events.emit(
          InstanceStopEvent.type,
          new InstanceStopEvent({
            trace,
          }),
        );

        resolve(this);
      } catch (err) {
        const error = err instanceof Error ? err : new Error(String(err));

        this.logger?.error('error closing instance', {
          module: Hive.name,
          trace: trace,
          dur: formatDuration(operation.duration),
          err: JSON.stringify(serializeError(error)),
        });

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
   * const resources = await hive.list();
   * ```
   *
   * @example ```
   * // List all child Resources of a specific Resource.
   * const children = await hive.list({
   *   parent: {
   *     type: 'database',
   *     id: 'my-db',
   *   },
   * });
   * ```
   *
   * @returns Promise resolving an Array containing the Metadata for the
   * listed Resources.
   */
  public list(opts?: {
    parent?: Selector<'namespace' | 'database'> | null | undefined;
    trace?: Trace | null | undefined;
  }): Promise<Array<DatabaseMetadata | NamespaceMetadata>> {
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
   * await hive.create({
   *   type: 'database',
   *   id: 'my-database', // Optional.
   *   contents: new Uint8Array(), // Optional.
   * });
   * ```
   *
   * @returns Promise resolving to the created Resource.
   */
  public create<const S extends Selector>(
    resource: Selector | SelectorInput,
    opts?: CreateResourceOptions<S>,
  ): Promise<{
    resource: InstanceFor<S>;
    metadata: MetadataFor<S>;
  }> {
    const trace = opts?.trace ?? crypto.randomUUID();

    const selector = resource instanceof Selector ? resource : new Selector(resource);

    switch (selector.type) {
      case 'database':
      case 'snapshot':
      case 'branch': {
        const contents =
          (opts as CreateResourceOptions<Selector<'database' | 'snapshot' | 'branch'>>)
            ?.contents ?? SQLITE_FIXTURE;

        return this.storage.create(
          selector as S,
          {
            trace,
            contents,
          } as CreateResourceOptions<S>,
        );
      }

      case 'namespace':
        return this.storage.create(
          selector as S,
          {
            trace,
          } as CreateResourceOptions<S>,
        );
    }
  }

  /**
   * Check if a Resource exists.
   *
   * @param resource Details of the Resource to check.
   * @param opts Options for checking the Resource.
   *
   * @example ```
   * // Check if a Resource exists.
   * const exists = await hive.has({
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
   * const database = await hive.get({
   *   type: 'database',
   *   id: 'my-database',
   * });
   * ```
   *
   * @returns Promise resolving the requested Resource and its metadata.
   */
  public get<const _S extends Selector>(
    resource: Selector | SelectorInput,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<{
    // TODO (@juriadams): Make this work with Namespaces.
    resource: Database;
    metadata: DatabaseMetadata;
  }> {
    const trace = opts?.trace ?? crypto.randomUUID();

    const selector = resource instanceof Selector ? resource : new Selector(resource);

    return this.storage.get(selector, { trace });
  }

  public query<
    T extends ReadonlyArray<RowObject | RowValues> = ReadonlyArray<RowObject | RowValues>,
  >(
    resource:
      | Selector<'database' | 'snapshot' | 'branch'>
      | SelectorInput<'database' | 'snapshot' | 'branch'>,
    input: TransactionInput,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<TransactionResult<T>> {
    const trace = opts?.trace ?? crypto.randomUUID();

    const selector = resource instanceof Selector ? resource : new Selector(resource);

    const statements = (Array.isArray(input) ? input : input.statements).map(
      (statement) => ({
        sql: typeof statement === 'string' ? statement : statement.sql,
        params: typeof statement === 'string' ? null : (statement.params ?? null),
        method: typeof statement === 'string' ? 'all' : (statement.method ?? 'all'),
      }),
    ) satisfies Array<Statement>;

    const transaction = {
      statements,
      mode: Array.isArray(input) ? 'DEFERRED' : (input.mode ?? 'DEFERRED'),
    } satisfies Transaction;

    return this.storage.query(selector, transaction, { trace });
  }

  /**
   * Free a Resource.
   *
   * @param resource Details of the Resource to free.
   * @param opts Options for freeing the Resource.
   *
   * @example ```
   * // Free a Database.
   * await hive.free({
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
   * await hive.delete({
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
