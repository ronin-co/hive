import type { DatabaseDescriptor } from '@/lib/descriptor';
import type { Trace } from '@/lib/operation';
import type { Query, QueryInput, Row, StatementResult } from '@/lib/query';
import type { Storage } from '@/lib/storage';

export type DatabaseConfig = {
  /**
   * `DatabaseDescriptor` describing the Database.
   */
  descriptor: DatabaseDescriptor;

  /**
   * `Storage` instance responsible for managing this Database.
   */
  storage: Storage;
};

export class Database {
  public readonly type = 'database' as const;

  /**
   * Unique identifier of the Database.
   */
  public readonly id: string;

  /**
   * `DatabaseDescriptor` describing the Database.
   */
  public readonly descriptor: DatabaseDescriptor;

  /**
   * `Storage` instance responsible for managing this Database.
   */
  private readonly storage: Storage;

  constructor(config: DatabaseConfig) {
    this.id = config.descriptor.id;
    this.descriptor = config.descriptor;
    this.storage = config.storage;
  }

  public readonly getSize = (opts?: {
    trace?: Trace | null | undefined;
  }): Promise<number> => this.storage.getSize(this.descriptor, { trace: opts?.trace });

  public readonly getHash = (opts?: {
    trace?: Trace | null | undefined;
  }): Promise<string> => this.storage.getHash(this.descriptor, { trace: opts?.trace });

  public readonly getContents = (opts?: {
    trace?: Trace | null | undefined;
  }): Promise<Uint8Array> =>
    this.storage.getContents(this.descriptor, { trace: opts?.trace });

  public readonly setContents = async (
    contents: Uint8Array,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<this> =>
    this.storage
      .setContents(this.descriptor, contents, { trace: opts?.trace })
      .then(() => this);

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

    return this.storage.query(this.descriptor, query, { trace: opts?.trace });
  };

  public readonly free = async (opts?: {
    trace?: Trace | null | undefined;
  }): Promise<this> => {
    await this.storage.free(this.descriptor, { trace: opts?.trace });

    return this;
  };
}
