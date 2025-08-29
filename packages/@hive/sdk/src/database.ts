import type { ByteStream } from '@hive/streams';
import { ResourceNotInitializedError } from '@/errors/lib/resource';
import type { Trace } from '@/operation';
import { Selector, type SelectorInput } from '@/selector';
import type { Storage } from '@/storage';
import type {
  RowObject,
  RowValues,
  Statement,
  Transaction,
  TransactionInput,
  TransactionResult,
} from '@/transaction';

export type DatabaseMetadata = {
  size: number;
} & Record<string, string | number | boolean | null>;

export type DatabaseConfig<T extends 'database' | 'branch' | 'snapshot' = 'database'> =
  Omit<SelectorInput<T>, 'type' | 'id'> & {
    /**
     * Type of the Database.
     *
     * Either `'database'`, `'snapshot'`, or `'branch'`.
     *
     * @default `'database'`
     */
    type?: T | null | undefined;

    /**
     * Unique identifier of the Database within the scope of its parent.
     *
     * @default `crypto.randomUUID()`
     */
    id?: string | null | undefined;

    /**
     * Parent of the Database.
     *
     * @default `null`
     */
    parent?:
      | Selector['key']
      | Selector<
          T extends 'namespace'
            ? 'namespace'
            : T extends 'database'
              ? 'namespace'
              : 'database'
        >
      | null
      | undefined;

    /**
     * `Storage` instance to use for persisting the Database.
     *
     * If not set, the Database must be initialized by passing it to either
     * `hive.create()` or `hive.get()`.
     */
    storage?: Storage | null | undefined;
  };

export class Database<
  T extends 'database' | 'branch' | 'snapshot' = 'database',
> extends Selector<T> {
  /**
   * `Storage` instance to use for persisting the Database.
   *
   * If not set, the Database must be initialized by passing it to either
   * `hive.create()` or `hive.get()`.
   */
  public storage: Storage | null = null;

  constructor(config?: DatabaseConfig<T> | null | undefined) {
    super({
      type: config?.type ?? ('database' as T),
      id: config?.id ?? crypto.randomUUID(),
      parent: config?.parent ?? null,
    });

    this.storage = config?.storage ?? null;
  }

  /**
   * Get the metadata stored for the Database.
   *
   * @param opts Options for getting the metadata stored for the Database.
   *
   * @returns Promise resolving with the metadata stored for the Database.
   *
   * @throws `ResourceNotFoundError` if the Database was not found.
   * @throws `ResourceNotInitializedError` if the Database is not initialized.
   * To initialize the Database, pass it to either `hive.create()` or `hive.get()`.
   */
  public readonly getMetadata = (opts?: {
    /**
     * Trace to associate the operation with.
     *
     * @default `null`
     */
    trace?: Trace | null | undefined;
  }): Promise<DatabaseMetadata> => {
    if (!this.storage) throw new ResourceNotInitializedError(this);

    return this.storage.getMetadata(this as Selector<'database'>, {
      trace: opts?.trace,
    });
  };

  /**
   * Update the metadata stored for the Database.
   *
   * @param metadata Metadata to store.
   * @param opts Options for storing the metadata of the Database.
   *
   * @returns Promise resolving when the metadata of the Database has
   * been stored.
   *
   * @throws `ResourceNotFoundError` if the Database was not found.
   * @throws `ResourceNotInitializedError` if the Database is not initialized.
   * To initialize the Database, pass it to either `hive.create()` or `hive.get()`.
   */
  public readonly setMetadata = (
    metadata: Omit<DatabaseMetadata, 'size'>,
    opts?: {
      /**
       * Trace to associate the operation with.
       *
       * @default `null`
       */
      trace?: Trace | null | undefined;
    },
  ): Promise<DatabaseMetadata> => {
    if (!this.storage) throw new ResourceNotInitializedError(this);

    return this.storage.setMetadata(this as Selector<'database'>, metadata, {
      trace: opts?.trace,
    });
  };

  /**
   * Get the size of the Database.
   *
   * @param opts Options for getting the size of the Database.
   *
   * @returns Promise resolving with the size of the Database.
   *
   * @throws `ResourceNotFoundError` if the Database was not found.
   * @throws `ResourceNotInitializedError` if the Database is not initialized.
   * To initialize the Database, pass it to either `hive.create()` or `hive.get()`.
   */
  public readonly getSize = (opts?: {
    /**
     * Trace to associate the operation with.
     *
     * @default `null`
     */
    trace?: Trace | null | undefined;
  }): Promise<number> => {
    if (!this.storage) throw new ResourceNotInitializedError(this);

    return this.storage.getSize(this, { trace: opts?.trace });
  };

  /**
   * Get the contents of the Database.
   *
   * @param opts Options for getting the contents of the Database.
   *
   * @returns Promise resolving with the contents of the Database.
   *
   * @throws `ResourceNotFoundError` if the Database was not found.
   * @throws `ResourceNotInitializedError` if the Database is not initialized.
   * To initialize the Database, pass it to either `hive.create()` or `hive.get()`.
   */
  public readonly getContents = (opts?: {
    /**
     * Trace to associate the operation with.
     *
     * @default `null`
     */
    trace?: Trace | null | undefined;
  }): Promise<ByteStream> => {
    if (!this.storage) throw new ResourceNotInitializedError(this);

    return this.storage.getContents(this, { trace: opts?.trace });
  };

  /**
   * Update the contents of the Database.
   *
   * @param contents Contents to store.
   * @param opts Options for storing the contents of the Database.
   *
   * @returns Promise resolving when the contents of the Database have been
   * stored.
   *
   * @throws `ResourceNotFoundError` if the Database was not found.
   * @throws `ResourceNotInitializedError` if the Database is not initialized.
   * To initialize the Database, pass it to either `hive.create()` or `hive.get()`.
   */
  public readonly setContents = async (
    contents:
      | ByteStream
      | Uint8Array
      | Selector<'database'>
      | Selector<'snapshot'>
      | Selector<'branch'>,
    opts?: {
      /**
       * Trace to associate the operation with.
       *
       * @default `null`
       */
      trace?: Trace | null | undefined;
    },
  ): Promise<this> => {
    if (!this.storage) throw new ResourceNotInitializedError(this);

    return this.storage
      .setContents(this, contents, { trace: opts?.trace })
      .then(() => this);
  };

  /**
   * Query the Database.
   *
   * @param opts Object consisting of the Query as well as various other
   * shared options.
   *
   * @returns Promise resolving with the result of the query.
   *
   * @throws `ResourceNotFoundError` if the Database was not found.
   *
   * @example
   * ```ts
   * // Single query with typed result.
   * const [{ rows }] = await db.query<User>(['SELECT * FROM users']);
   *
   * // Multiple queries with typed results.
   * const [{ rows: accounts }, { rows: products }] = await db.query<[Account, Product]>([
   *   'SELECT * FROM accounts;',
   *   'SELECT * FROM products;'
   * ]);
   * ```
   */
  public readonly query = <
    T extends ReadonlyArray<RowObject | RowValues> = ReadonlyArray<RowObject | RowValues>,
  >(
    input: TransactionInput,
    opts?:
      | {
          /**
           * Trace to associate the operation with.
           *
           * @default `null`
           */
          trace?: Trace | null | undefined;
        }
      | null
      | undefined,
  ): Promise<TransactionResult<T>> => {
    if (!this.storage) throw new ResourceNotInitializedError(this);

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

    return this.storage.query(this, transaction, { trace: opts?.trace });
  };

  /**
   * Free the Database.
   *
   * @param opts Options for freeing the Database.
   *
   * @returns Promise resolving when the Database has been freed.
   *
   * @throws `ResourceNotFoundError` if the Database was not found.
   * @throws `ResourceNotInitializedError` if the Database is not initialized.
   * To initialize the Database, pass it to either `hive.create()` or `hive.get()`.
   */
  public readonly free = async (opts?: {
    /**
     * Trace to associate the operation with.
     *
     * @default `null`
     */
    trace?: Trace | null | undefined;
  }): Promise<this> => {
    if (!this.storage) throw new ResourceNotInitializedError(this);

    await this.storage.free(this, { trace: opts?.trace });

    return this;
  };
}
