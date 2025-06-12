import type { Trace } from '@/lib/operation';
import type { Query, QueryInput, Row, StatementResult } from '@/lib/query';
import { Selector, type SelectorInput } from '@/lib/selector';
import type { Storage } from '@/lib/storage';
import type { ByteStream } from '@sqlite-engine/streams';

export type DatabaseMetadata = Record<string, string | number | boolean | null>;

export type DatabaseConfig = Omit<SelectorInput, 'type' | 'id'> & {
  /**
   * Type of the Database.
   *
   * Either `'database'`, `'snapshot'`, or `'branch'`.
   *
   * @default `'database'`
   */
  type?: SelectorInput['type'] | null | undefined;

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

export class Database extends Selector {
  /**
   * `Storage` instance managing the Database.
   */
  private readonly storage: Storage;

  constructor(config: DatabaseConfig) {
    super({
      type: config.type ?? 'database',
      id: config.id ?? crypto.randomUUID(),
      parent: config.parent ?? null,
    });

    this.storage = config.storage;
  }

  public readonly getSize = (opts?: {
    trace?: Trace | null | undefined;
  }): Promise<number> => this.storage.getSize(this, { trace: opts?.trace });

  public readonly getHash = (opts?: {
    trace?: Trace | null | undefined;
  }): Promise<string> => this.storage.getHash(this, { trace: opts?.trace });

  public readonly getContents = (opts?: {
    trace?: Trace | null | undefined;
  }): Promise<ByteStream> => this.storage.getContents(this, { trace: opts?.trace });

  public readonly setContents = async (
    contents: ByteStream | Uint8Array | Selector,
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
