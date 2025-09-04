import type { Database, DatabaseMetadata } from '@hive/sdk/database';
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
import { Selector, type SelectorInput } from '@hive/sdk/selector';
import { SQLITE_FIXTURE } from '@hive/sdk/sqlite';
import type { Storage } from '@hive/sdk/storage';
import type {
  RowObject,
  RowValues,
  Statement,
  Transaction,
  TransactionInput,
  TransactionResult,
} from '@hive/sdk/transaction';

export type HiveDependencies = {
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
  storage: Hive['storage'];

  /**
   * Reference to the `onError` handler configured on the `Hive` instance.
   */
  onError: Hive['onError'];
};

export type HiveConfig = {
  /**
   * `Storage` instance to use for persisting binary contents and other state.
   *
   * @example ```
   * new Hive({
   *   storage: new MemoryStorage(),
   * });
   * ```
   *
   * @example ```
   * new Hive({
   *   storage: ({ logger, events }) => new MemoryStorage({ logger, events }),
   * });
   * ```
   */
  storage: Storage | ((params: HiveDependencies) => Storage);

  /**
   * Identifier for the `Hive` instance. Primarily used for logging.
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
  onError?: ((event: UnexpectedErrorEvent) => void) | null | undefined;
};

export class Hive {
  public static readonly name = 'hive';

  /**
   * Unique identifier for the `Hive` instance.
   *
   * Used primarily for communication and logging.
   */
  public readonly id: string;

  /**
   * `Logger` instance the `Hive` instance uses for logging.
   *
   * Optional.
   */
  public readonly logger: Logger | null;

  /**
   * `Storage` implementation the `Hive` instance manages.
   */
  public readonly storage: Storage;

  /**
   * `EventEmitter` instance internal events are emitted through.
   */
  public readonly events: EventEmitter<EventMap>;

  /**
   * Error handler invoked when an error occurs.
   */
  public readonly onError: (event: UnexpectedErrorEvent) => void;

  /**
   * If currently starting, the Promise resolving when the `Hive` instance
   * has started.
   */
  public starting: Promise<Hive> | null;

  /**
   * If currently stopping, the Promise resolving when the `Hive` instance
   * has stopped.
   */
  public stopping: Promise<Hive> | null;

  constructor(config: HiveConfig) {
    this.id = config.id ?? crypto.randomUUID();
    this.logger = config.logger ?? null;
    this.events = config.events ?? new EventEmitter<EventMap>();
    this.onError = config.onError ?? (() => {});

    this.starting = null;
    this.stopping = null;

    this.storage =
      typeof config.storage === 'function'
        ? config.storage({
            id: this.id,
            logger: this.logger,
            events: this.events,
            // @ts-expect-error - Here, the reference is shared explicitly.
            storage: this.storage,
            onError: this.onError,
          })
        : config.storage;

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
      const trace = opts?.trace ?? crypto.randomUUID();
      const operation = new Operation({
        type: InstanceStartEvent.type,
        trace,
      });

      try {
        // Start the `Storage` instance.
        await this.storage.start({ trace });

        this.logger?.info('initialized instance', {
          module: Hive.name,
          trace: trace,
          dur: formatDuration(operation.duration),
        });

        this.events.emit(
          InstanceStartEvent.type,
          new InstanceStartEvent({
            trace,
          }),
        );

        resolve(this);
      } catch (err) {
        const error = err instanceof Error ? err : new Error(String(err));

        this.logger?.error(`error initializing instance (${error.message})`, {
          module: Hive.name,
          trace: trace,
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
