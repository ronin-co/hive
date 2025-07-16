import type { ByteStream } from '@hive/streams';
import type { Trace } from '@/lib/operation';
import type { Query, QueryResult, Row, Statement } from '@/lib/query';
import { Selector, type SelectorInput } from '@/lib/selector';
import type { Storage } from '@/lib/storage';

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
     * @default `'main'`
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
     * `Storage` instance managing the Database.
     */
    storage: Storage;
  };

export class Database<
  T extends 'database' | 'branch' | 'snapshot' = 'database',
> extends Selector<T> {
  /**
   * `Storage` instance managing the Database.
   */
  private readonly storage: Storage;

  constructor(config: DatabaseConfig<T>) {
    super({
      type: config.type ?? ('database' as T),
      id: config.id ?? crypto.randomUUID(),
      parent: config.parent ?? null,
    });

    this.storage = config.storage;
  }

  /**
   * Get the metadata stored for the Database.
   *
   * @param opts Options for getting the metadata stored for the Database.
   *
   * @returns Promise resolving with the metadata stored for the Database.
   *
   * @throws `ResourceNotFoundError` if the Database was not found.
   */
  public readonly getMetadata = (opts?: {
    /**
     * Trace to associate the operation with.
     *
     * @default `null`
     */
    trace?: Trace | null | undefined;
  }): Promise<DatabaseMetadata> =>
    this.storage.getMetadata(this as Selector<'database'>, {
      trace: opts?.trace,
    });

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
  ): Promise<DatabaseMetadata> =>
    this.storage.setMetadata(this as Selector<'database'>, metadata, {
      trace: opts?.trace,
    });

  /**
   * Get the size of the Database.
   *
   * @param opts Options for getting the size of the Database.
   *
   * @returns Promise resolving with the size of the Database.
   *
   * @throws `ResourceNotFoundError` if the Database was not found.
   */
  public readonly getSize = (opts?: {
    /**
     * Trace to associate the operation with.
     *
     * @default `null`
     */
    trace?: Trace | null | undefined;
  }): Promise<number> => this.storage.getSize(this, { trace: opts?.trace });

  /**
   * Get the contents of the Database.
   *
   * @param opts Options for getting the contents of the Database.
   *
   * @returns Promise resolving with the contents of the Database.
   *
   * @throws `ResourceNotFoundError` if the Database was not found.
   */
  public readonly getContents = (opts?: {
    /**
     * Trace to associate the operation with.
     *
     * @default `null`
     */
    trace?: Trace | null | undefined;
  }): Promise<ByteStream> => this.storage.getContents(this, { trace: opts?.trace });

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
  ): Promise<this> =>
    this.storage.setContents(this, contents, { trace: opts?.trace }).then(() => this);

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
   * // Single query with typed result
   * const [{ rows }] = await db.query<User>(['SELECT * FROM users']);
   *
   * // Multiple queries with tuple types
   * const [{ rows: accounts }, { rows: products }] = await db.query<[Account, Product]>([
   *   'SELECT * FROM accounts;',
   *   'SELECT * FROM products;'
   * ]);
   * ```
   */
  public readonly query = <T extends ReadonlyArray<Row> = ReadonlyArray<Row>>(
    statements: Array<Statement>,
    opts?:
      | (Omit<Query, 'statements'> & {
          /**
           * Trace to associate the operation with.
           *
           * @default `null`
           */
          trace?: Trace | null | undefined;
        })
      | null
      | undefined,
  ): Promise<QueryResult<T>> => {
    const query: Query = {
      statements,
      transaction: opts?.transaction ?? 'DEFERRED',
    };

    return this.storage.query(this, query, { trace: opts?.trace });
  };

  /**
   * Free the Database.
   *
   * @param opts Options for freeing the Database.
   *
   * @returns Promise resolving when the Database has been freed.
   *
   * @throws `ResourceNotFoundError` if the Database was not found.
   */
  public readonly free = async (opts?: {
    /**
     * Trace to associate the operation with.
     *
     * @default `null`
     */
    trace?: Trace | null | undefined;
  }): Promise<this> => {
    await this.storage.free(this, { trace: opts?.trace });

    return this;
  };
}
