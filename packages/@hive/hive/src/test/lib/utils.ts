import type { DatabaseMetadata } from '@hive/sdk/database';
import type { NamespaceMetadata } from '@hive/sdk/namespace';
import type { Trace } from '@hive/sdk/operation';
import type {
  Transaction,
  TransactionResult,
  RowObject,
  RowValues,
} from '@hive/sdk/transaction';
import type {
  InstanceFor,
  MetadataFor,
  ReturnedMetadataFor,
  Selector,
} from '@hive/sdk/selector';
import { Storage } from '@hive/sdk/storage';
import type { ByteStream } from '@hive/streams';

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
    start: [] as Array<Parameters<Storage['start']>>,
    stop: [] as Array<Parameters<Storage['stop']>>,
    create: [] as Array<Parameters<Storage['create']>>,
    list: [] as Array<Parameters<Storage['list']>>,
    has: [] as Array<Parameters<Storage['has']>>,
    get: [] as Array<Parameters<Storage['get']>>,
    getMetadata: [] as Array<Parameters<Storage['getMetadata']>>,
    setMetadata: [] as Array<Parameters<Storage['setMetadata']>>,
    getSize: [] as Array<Parameters<Storage['getSize']>>,
    getContents: [] as Array<Parameters<Storage['getContents']>>,
    setContents: [] as Array<Parameters<Storage['setContents']>>,
    query: [] as Array<Parameters<Storage['query']>>,
    free: [] as Array<Parameters<Storage['free']>>,
    delete: [] as Array<Parameters<Storage['delete']>>,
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

  public override create<const S extends Selector>(
    resource: S,
    opts?: {
      trace?: Trace | null | undefined;
    } & (S['type'] extends 'namespace'
      ? {
          metadata?: NamespaceMetadata | null | undefined;
        }
      : {
          metadata?: Omit<DatabaseMetadata, 'size'> | null | undefined;
          contents?:
            | ByteStream
            | Uint8Array
            | Selector<'database' | 'snapshot' | 'branch'>
            | null
            | undefined;
        }),
  ): Promise<InstanceFor<S>> {
    this.invocations.create.push([resource, opts]);

    return this.storage.create(resource, opts);
  }

  public override list(opts?: {
    parent?: Selector<'namespace' | 'database'> | null | undefined;
    trace?: Trace | null | undefined;
  }): Promise<Array<Selector>> {
    this.invocations.list.push([opts]);

    return this.storage.list(opts);
  }

  public override has(
    resource: Selector,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<boolean> {
    this.invocations.has.push([resource, opts]);

    return this.storage.has(resource, opts);
  }

  public override get<const S extends Selector>(
    resource: S,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<InstanceFor<S>> {
    this.invocations.get.push([resource, opts]);

    return this.storage.get(resource, opts);
  }

  public override getMetadata<const S extends Selector>(
    resource: S,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<ReturnedMetadataFor<S>> {
    this.invocations.getMetadata.push([resource, opts]);

    return this.storage.getMetadata(resource, opts);
  }

  public override setMetadata<const S extends Selector>(
    resource: S,
    metadata: MetadataFor<S>,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<ReturnedMetadataFor<S>> {
    this.invocations.setMetadata.push([resource, metadata, opts]);

    return this.storage.setMetadata(resource, metadata, opts);
  }

  public override getSize(
    resource: Selector<'database' | 'snapshot' | 'branch'>,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<number> {
    this.invocations.getSize.push([resource, opts]);

    return this.storage.getSize(resource, opts);
  }

  public override getContents(
    resource: Selector<'database' | 'snapshot' | 'branch'>,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<ByteStream> {
    this.invocations.getContents.push([resource, opts]);

    return this.storage.getContents(resource, opts);
  }

  public override setContents(
    resource: Selector<'database' | 'snapshot' | 'branch'>,
    contents: ByteStream | Uint8Array | Selector<'database' | 'snapshot' | 'branch'>,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<void> {
    this.invocations.setContents.push([resource, contents, opts]);

    return this.storage.setContents(resource, contents, opts);
  }

  public override query<
    T extends ReadonlyArray<RowObject | RowValues> = ReadonlyArray<RowObject | RowValues>,
  >(
    resource: Selector<'database' | 'snapshot' | 'branch'>,
    transaction: Transaction,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<TransactionResult<T>> {
    this.invocations.query.push([resource, transaction, opts]);

    return this.storage.query(resource, transaction, opts);
  }

  public override free(
    resource: Selector,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<void> {
    this.invocations.free.push([resource, opts]);

    return this.storage.free(resource, opts);
  }

  public override delete(
    resource: Selector,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<void> {
    this.invocations.delete.push([resource, opts]);

    return this.storage.delete(resource, opts);
  }
}
