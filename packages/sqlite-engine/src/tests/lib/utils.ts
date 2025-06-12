import {
  type Query,
  type Resource,
  type Row,
  type Selector,
  type StatementResult,
  Storage,
  type Trace,
} from '@sqlite-engine/sdk';
import type { ByteStream } from '@sqlite-engine/streams';

export const ARTIFICIAL_DELAY = 'GITHUB_ACTIONS' in process.env ? 50 : 10;

/**
 * Testing utility which keeps track of all method invocations and the
 * arguments they were invoked with.
 */
export class MockStorage extends Storage {
  /**
   * Storage instance to delegate calls to.
   */
  private readonly storage: Storage;

  /**
   * Map containing all method invocations and the arguments they were
   * invoked with.
   */
  public readonly invocations = {
    start: new Array<Parameters<Storage['start']>>(),
    stop: new Array<Parameters<Storage['stop']>>(),
    create: new Array<Parameters<Storage['create']>>(),
    list: new Array<Parameters<Storage['list']>>(),
    has: new Array<Parameters<Storage['has']>>(),
    get: new Array<Parameters<Storage['get']>>(),
    getSize: new Array<Parameters<Storage['getSize']>>(),
    getHash: new Array<Parameters<Storage['getHash']>>(),
    getContents: new Array<Parameters<Storage['getContents']>>(),
    setContents: new Array<Parameters<Storage['setContents']>>(),
    query: new Array<Parameters<Storage['query']>>(),
    free: new Array<Parameters<Storage['free']>>(),
    delete: new Array<Parameters<Storage['delete']>>(),
  };

  public get totalInvocations() {
    return Object.values(this.invocations).reduce(
      (acc, invocations) => acc + invocations.length,
      0,
    );
  }

  constructor(storage: Storage) {
    super();

    this.storage = storage;
  }

  public override start(opts?: { trace?: Trace | null | undefined }) {
    this.invocations.start.push([opts]);

    return this.storage.start(opts).then(() => this);
  }

  public override stop(opts?: { trace?: Trace | null | undefined }) {
    this.invocations.stop.push([opts]);

    return this.storage.stop(opts).then(() => this);
  }

  public override create(
    resource: Selector | Resource,
    contents: ByteStream | Uint8Array | Selector | Resource,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<Resource> {
    this.invocations.create.push([resource, contents, opts]);

    return this.storage.create(resource, contents, opts);
  }

  public override list(opts?: {
    parent?: Selector | Resource | null | undefined;
    trace?: Trace | null | undefined;
  }): Promise<Array<Selector>> {
    this.invocations.list.push([opts]);

    return this.storage.list(opts);
  }

  public override has(
    resource: Selector | Resource,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<boolean> {
    this.invocations.has.push([resource, opts]);

    return this.storage.has(resource, opts);
  }

  public override get(
    resource: Selector | Resource,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<Resource> {
    this.invocations.get.push([resource, opts]);

    return this.storage.get(resource, opts);
  }

  public override getSize(
    resource: Selector | Resource,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<number> {
    this.invocations.getSize.push([resource, opts]);

    return this.storage.getSize(resource, opts);
  }

  public override getHash(
    resource: Selector | Resource,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<string> {
    this.invocations.getHash.push([resource, opts]);

    return this.storage.getHash(resource, opts);
  }

  public override getContents(
    resource: Selector | Resource,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<ByteStream> {
    this.invocations.getContents.push([resource, opts]);

    return this.storage.getContents(resource, opts);
  }

  public override setContents(
    resource: Selector | Resource,
    contents: ByteStream | Uint8Array | Selector | Resource,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<void> {
    this.invocations.setContents.push([resource, contents, opts]);

    return this.storage.setContents(resource, contents, opts);
  }

  public override query<T extends Array<Row>>(
    resource: Selector | Resource,
    query: Query,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<StatementResult<T>> {
    this.invocations.query.push([resource, query, opts]);

    return this.storage.query(resource, query, opts);
  }

  public override free(
    resource: Selector | Resource,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<void> {
    this.invocations.free.push([resource, opts]);

    return this.storage.free(resource, opts);
  }

  public override delete(
    resource: Selector | Resource,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<void> {
    this.invocations.delete.push([resource, opts]);

    return this.storage.delete(resource, opts);
  }
}
