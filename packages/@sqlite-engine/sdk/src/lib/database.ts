import type { ByteStream } from '@sqlite-engine/streams';
import type { Trace } from '@/lib/operation';
import type { Query, QueryInput, Row, StatementResult } from '@/lib/query';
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
   * Get the metadata of the Database.
   *
   * @param opts Options for getting the metadata of the Database.
   *
   * @returns Promise resolving with the metadata of the Database.
   */
  public readonly getMetadata = (opts?: {
    trace?: Trace | null | undefined;
  }): Promise<DatabaseMetadata> =>
    this.storage.getMetadata(this as Selector<'database'>, {
      trace: opts?.trace,
    });

  /**
   * Set the metadata of the Database.
   *
   * @param metadata Metadata to set.
   * @param opts Options for setting the metadata of the Database.
   *
   * @returns Promise resolving when the metadata of the Database has been set.
   */
  public readonly setMetadata = (
    metadata: Partial<DatabaseMetadata>,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<DatabaseMetadata> =>
    this.storage.setMetadata(this as Selector<'database'>, metadata, {
      trace: opts?.trace,
    });

  public readonly getSize = (opts?: {
    trace?: Trace | null | undefined;
  }): Promise<number> => this.storage.getSize(this, { trace: opts?.trace });

  public readonly getContents = (opts?: {
    trace?: Trace | null | undefined;
  }): Promise<ByteStream> => this.storage.getContents(this, { trace: opts?.trace });

  public readonly setContents = async (
    contents:
      | ByteStream
      | Uint8Array
      | Selector<'database'>
      | Selector<'snapshot'>
      | Selector<'branch'>,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<this> =>
    this.storage.setContents(this, contents, { trace: opts?.trace }).then(() => this);

  public readonly query = <T extends Array<Row>>(
    opts: QueryInput & {
      trace?: Trace | null | undefined;
    },
  ): Promise<StatementResult<T>> => {
    const query: Query = {
      statements: opts.statements ?? [],
      transaction: opts.transaction ?? 'DEFERRED',
      raw: opts.raw ?? false,
    };

    return this.storage.query(this, query, { trace: opts?.trace });
  };

  public readonly free = async (opts?: {
    trace?: Trace | null | undefined;
  }): Promise<this> => {
    await this.storage.free(this, { trace: opts?.trace });

    return this;
  };
}
