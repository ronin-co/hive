import type { ByteStream } from '@sqlite-engine/streams';
import type { Trace } from '@/lib/operation';
import type { Query, QueryInput, Row, StatementResult } from '@/lib/query';
import type { ResourceType, Selector } from '@/lib/selector';
import type { Storage } from '@/lib/storage';

export type ResourceMetadata = Record<string, string | number | boolean | null>;

export type ResourceConfig = {
  /**
   * `Selector` used for identifying and accessing the Resource.
   */
  selector: Selector;

  /**
   * `Storage` instance managing the Resource.
   */
  storage: Storage;
};

export class Resource {
  /**
   * Type of the Resource.
   */
  public readonly type: ResourceType;

  /**
   * Unique identifier of the Resource.
   */
  public readonly id: string;

  /**
   * `Selector` used for identifying and accessing the Resource.
   */
  public readonly selector: Selector;

  /**
   * `Selector` of the parent Resource, if any. Makes `Resource` compliant with
   * the `Selector` interface.
   */
  public readonly parent: Selector | null;

  /**
   * `Storage` instance managing the Resource.
   */
  private readonly storage: Storage;

  constructor(config: ResourceConfig) {
    this.type = config.selector.type;
    this.id = config.selector.id;
    this.selector = config.selector;
    this.parent = config.selector.parent;
    this.storage = config.storage;
  }

  public readonly getSize = (opts?: {
    trace?: Trace | null | undefined;
  }): Promise<number> => this.storage.getSize(this.selector, { trace: opts?.trace });

  public readonly getHash = (opts?: {
    trace?: Trace | null | undefined;
  }): Promise<string> => this.storage.getHash(this.selector, { trace: opts?.trace });

  public readonly getContents = (opts?: {
    trace?: Trace | null | undefined;
  }): Promise<ByteStream> =>
    this.storage.getContents(this.selector, { trace: opts?.trace });

  public readonly setContents = async (
    contents: ByteStream | Uint8Array | Selector,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<this> =>
    this.storage
      .setContents(this.selector, contents, { trace: opts?.trace })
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

    return this.storage.query(this.selector, query, { trace: opts?.trace });
  };

  public readonly free = async (opts?: {
    trace?: Trace | null | undefined;
  }): Promise<this> => {
    await this.storage.free(this.selector, { trace: opts?.trace });

    return this;
  };
}
