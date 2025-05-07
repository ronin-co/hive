import type { BranchDescriptor } from '@/lib/descriptor';
import type { Trace } from '@/lib/operation';
import type { Query, QueryInput, Row, StatementResult } from '@/lib/query';
import type { Storage } from '@/lib/storage';

export type BranchConfig = {
  /**
   * `BranchDescriptor` describing the Branch.
   */
  descriptor: BranchDescriptor;

  /**
   * `Storage` instance responsible for managing this Branch.
   */
  storage: Storage;
};

export class Branch {
  public readonly type = 'branch' as const;

  /**
   * Unique identifier of the Branch.
   */
  public readonly id: string;

  /**
   * `BranchDescriptor` describing the Branch.
   */
  public readonly descriptor: BranchDescriptor;

  /**
   * `Storage` instance responsible for managing Resources.
   */
  private readonly storage: Storage;

  constructor(config: BranchConfig) {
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
