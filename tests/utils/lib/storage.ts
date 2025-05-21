import {
  type Branch,
  type BranchDescriptor,
  type BranchFilter,
  type Database,
  type DatabaseDescriptor,
  type DatabaseFilter,
  type Query,
  type ResourceDescriptor,
  type ResourceFilter,
  type Row,
  type Snapshot,
  type SnapshotDescriptor,
  type SnapshotFilter,
  type StatementResult,
  Storage,
  type Trace,
} from '@sqlite-engine/sdk';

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
    snapshot: new Array<Parameters<Storage['snapshot']>>(),
    restore: new Array<Parameters<Storage['restore']>>(),
    branch: new Array<Parameters<Storage['branch']>>(),
    merge: new Array<Parameters<Storage['merge']>>(),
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

  public create(
    resource: DatabaseDescriptor,
    contents: Uint8Array,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<Database>;

  public create(
    resource: SnapshotDescriptor,
    contents: Uint8Array,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<Snapshot>;

  public create(
    resource: BranchDescriptor,
    contents: Uint8Array,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<Branch>;

  public override create(
    resource: ResourceDescriptor,
    contents: Uint8Array,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<Database | Snapshot | Branch> {
    this.invocations.create.push([resource, contents, opts]);

    return this.storage.create(resource as DatabaseDescriptor, contents, opts);
  }

  public override list(
    filter: DatabaseFilter,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<Array<DatabaseDescriptor>>;

  public override list(
    filter: SnapshotFilter,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<Array<SnapshotDescriptor>>;

  public override list(
    filter: BranchFilter,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<Array<BranchDescriptor>>;

  public override list(
    filter: ResourceFilter,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<
    Array<DatabaseDescriptor> | Array<SnapshotDescriptor> | Array<BranchDescriptor>
  > {
    this.invocations.list.push([filter, opts]);

    return this.storage.list(filter as DatabaseFilter, opts);
  }

  public override has(
    resource: ResourceDescriptor,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<boolean> {
    this.invocations.has.push([resource, opts]);

    return this.storage.has(resource, opts);
  }

  public get(
    resource: DatabaseDescriptor,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<Database>;

  public get(
    resource: SnapshotDescriptor,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<Snapshot>;

  public get(
    resource: BranchDescriptor,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<Branch>;

  public override get(
    resource: ResourceDescriptor,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<Database | Snapshot | Branch> {
    this.invocations.get.push([resource, opts]);

    return this.storage.get(resource as DatabaseDescriptor, opts);
  }

  public override getSize(
    resource: ResourceDescriptor,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<number> {
    this.invocations.getSize.push([resource, opts]);

    return this.storage.getSize(resource, opts);
  }

  public override getHash(
    resource: ResourceDescriptor,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<string> {
    this.invocations.getHash.push([resource, opts]);

    return this.storage.getHash(resource, opts);
  }

  public override getContents(
    resource: ResourceDescriptor,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<Uint8Array> {
    this.invocations.getContents.push([resource, opts]);

    return this.storage.getContents(resource, opts);
  }

  public override setContents(
    resource: ResourceDescriptor,
    contents: Uint8Array,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<void> {
    this.invocations.setContents.push([resource, contents, opts]);

    return this.storage.setContents(resource, contents, opts);
  }

  public override query<T extends Array<Row>>(
    resource: ResourceDescriptor,
    query: Query,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<StatementResult<T>> {
    this.invocations.query.push([resource, query, opts]);

    return this.storage.query(resource, query, opts);
  }

  public override free(
    resource: ResourceDescriptor,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<void> {
    this.invocations.free.push([resource, opts]);

    return this.storage.free(resource, opts);
  }

  public override delete(
    resource: ResourceDescriptor,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<void> {
    this.invocations.delete.push([resource, opts]);

    return this.storage.delete(resource, opts);
  }

  public override snapshot(
    source: DatabaseDescriptor,
    target: SnapshotDescriptor,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<void> {
    this.invocations.snapshot.push([source, target, opts]);

    return this.storage.snapshot(source, target, opts);
  }

  public override restore(
    source: SnapshotDescriptor,
    target: DatabaseDescriptor,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<void> {
    this.invocations.restore.push([source, target, opts]);

    return this.storage.restore(source, target, opts);
  }

  public override branch(
    source: DatabaseDescriptor,
    target: BranchDescriptor,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<void> {
    this.invocations.branch.push([source, target, opts]);

    return this.storage.branch(source, target, opts);
  }

  public override merge(
    source: BranchDescriptor,
    target: DatabaseDescriptor,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<void> {
    this.invocations.merge.push([source, target, opts]);

    return this.storage.merge(source, target, opts);
  }
}
