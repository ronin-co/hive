import {
  type Binding,
  Branch,
  type BranchDescriptor,
  type BranchFilter,
  Database,
  type DatabaseDescriptor,
  type DatabaseFilter,
  type Driver,
  type EventEmitter,
  type EventMap,
  type Logger,
  Operation,
  type Query,
  ResourceBranchEvent,
  type ResourceDescriptor,
  ResourceExistsError,
  type ResourceFilter,
  ResourceGetContentsEvent,
  ResourceGetHashEvent,
  ResourceGetSizeEvent,
  ResourceMergeEvent,
  ResourceNotFoundError,
  ResourceQueryEvent,
  ResourceRestoreEvent,
  ResourceSetContentsEvent,
  ResourceSnapshotEvent,
  type Row,
  Snapshot,
  type SnapshotDescriptor,
  type SnapshotFilter,
  type StatementResult,
  Storage,
  StorageCreateEvent,
  StorageDeleteEvent,
  StorageFreeEvent,
  StorageGetEvent,
  StorageHasEvent,
  StorageListEvent,
  StorageStartEvent,
  StorageStopEvent,
  type Trace,
  getDescriptorFromIdentifier,
} from '@sqlite-engine/sdk';

export type MemoryStorageConfig = {
  /**
   * `Driver` instance to use for creating `Binding` instances for
   * managed Resources.
   */
  driver: Driver;

  /**
   * `EventEmitter` instance to emit events through.
   */
  events?: EventEmitter<EventMap> | null | undefined;

  /**
   * `Logger` instance to use for logging.
   */
  logger?: Logger | null | undefined;
};

export class MemoryStorage extends Storage {
  public static readonly name = 'memory-storage';

  /**
   * `Driver` instance to use for creating `Binding` instances for
   * managed Resources.
   */
  private readonly driver: Driver;

  /**
   * `EventEmitter` instance to emit events through.
   */
  private readonly events: EventEmitter<EventMap> | null = null;

  /**
   * `Logger` instance to use for logging.
   */
  private readonly logger: Logger | null = null;

  /**
   * Map containing all managed Resources and their corresponding
   * `Binding` instances.
   */
  private readonly storage: Map<string, Binding>;

  constructor(config: MemoryStorageConfig) {
    super();

    this.driver = config.driver;
    this.events = config.events ?? null;
    this.logger = config.logger ?? null;

    this.storage = new Map<string, Binding>();
  }

  public start(opts?: {
    trace?: Trace | null | undefined;
  }): Promise<this> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: StorageStartEvent.type,
      trace,
    });

    this.logger?.info(
      `[${MemoryStorage.name}] [${operation.duration.toFixed(2)}ms] started \`MemoryStorage\` instance`,
      {
        labels: {
          component_name: MemoryStorage.name,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
        },
      },
    );

    this.events?.emit(
      StorageStartEvent.type,
      new StorageStartEvent({
        trace,
      }),
    );

    return Promise.resolve(this);
  }

  public async stop(opts?: {
    trace?: Trace | null | undefined;
  }): Promise<this> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: StorageStopEvent.type,
      trace,
    });

    await Promise.all(
      this.storage
        .keys()
        .map((identifier) => getDescriptorFromIdentifier(identifier))
        .map((resource) => this.free(resource, opts)),
    );

    this.logger?.info(
      `[${MemoryStorage.name}] [${operation.duration.toFixed(2)}ms] stopped \`MemoryStorage\` instance`,
      {
        labels: {
          component_name: MemoryStorage.name,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
        },
      },
    );

    this.events?.emit(
      StorageStopEvent.type,
      new StorageStopEvent({
        trace,
      }),
    );

    return this;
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

  public async create(
    resource: ResourceDescriptor,
    contents: Uint8Array,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<Database | Snapshot | Branch> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: StorageCreateEvent.type,
      trace,
    });

    // Check if the Resource already exists.
    if (this.storage.has(resource.identifier)) throw new ResourceExistsError(resource);

    // Create a `Binding` instance for the Resource.
    const binding = await this.driver.bind(resource, contents, {
      trace,
    });

    // Add the `Binding` instance to the storage.
    this.storage.set(resource.identifier, binding);

    const res =
      resource.type === 'snapshot'
        ? new Snapshot({
            descriptor: resource,
            storage: this,
          })
        : resource.type === 'branch'
          ? new Branch({
              descriptor: resource,
              storage: this,
            })
          : new Database({
              descriptor: resource,
              storage: this,
            });

    this.logger?.info(
      `[${MemoryStorage.name}] [${operation.duration.toFixed(2)}ms] created ${resource.name}`,
      {
        labels: {
          component_name: MemoryStorage.name,
          ...resource.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
        },
      },
    );

    this.events?.emit(
      StorageCreateEvent.type,
      new StorageCreateEvent({
        trace,
        resource,
      }),
    );

    return res;
  }

  public list(
    filter: DatabaseFilter,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<Array<DatabaseDescriptor>>;

  public list(
    filter: SnapshotFilter,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<Array<SnapshotDescriptor>>;

  public list(
    filter: BranchFilter,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<Array<BranchDescriptor>>;

  // biome-ignore lint/complexity/noExcessiveCognitiveComplexity: Negligible.
  // biome-ignore lint/suspicious/useAwait: Intentional.
  public async list(
    filter: ResourceFilter,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<
    Array<DatabaseDescriptor> | Array<SnapshotDescriptor> | Array<BranchDescriptor>
  > {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: StorageListEvent.type,
      trace,
    });

    const results =
      filter.type === 'snapshot'
        ? new Array<SnapshotDescriptor>()
        : filter.type === 'branch'
          ? new Array<BranchDescriptor>()
          : new Array<DatabaseDescriptor>();

    switch (filter.type) {
      case 'snapshot': {
        for (const identifier of this.storage.keys()) {
          const resource = getDescriptorFromIdentifier(identifier);

          if (resource.type === 'snapshot')
            (results as Array<SnapshotDescriptor>).push(resource);
        }

        break;
      }

      case 'branch': {
        for (const identifier of this.storage.keys()) {
          const resource = getDescriptorFromIdentifier(identifier);

          if (resource.type === 'branch')
            (results as Array<BranchDescriptor>).push(resource);
        }

        break;
      }

      default: {
        for (const identifier of this.storage.keys()) {
          const resource = getDescriptorFromIdentifier(identifier);

          if (resource.type === 'database')
            (results as Array<DatabaseDescriptor>).push(resource);
        }

        break;
      }
    }

    this.logger?.info(
      `[${MemoryStorage.name}] [${operation.duration.toFixed(2)}ms] listed ${results.length} resources`,
      {
        labels: {
          component_name: MemoryStorage.name,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
        },
      },
    );

    this.events?.emit(
      StorageListEvent.type,
      new StorageListEvent({
        trace,
        filter,
        results: results.length,
      }),
    );

    return results;
  }

  // biome-ignore lint/suspicious/useAwait: Intentional.
  public async has(
    resource: ResourceDescriptor,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<boolean> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: StorageHasEvent.type,
      trace,
    });

    const res = this.storage.has(resource.identifier);

    this.logger?.info(
      `[${MemoryStorage.name}] [${operation.duration.toFixed(2)}ms] checked if ${resource.name} exists`,
      {
        labels: {
          component_name: MemoryStorage.name,
          ...resource.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
        },
      },
    );

    this.events?.emit(
      StorageHasEvent.type,
      new StorageHasEvent({
        trace,
        resource,
      }),
    );

    return res;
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

  // biome-ignore lint/suspicious/useAwait: Intentional.
  public async get(
    resource: ResourceDescriptor,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<Database | Snapshot | Branch> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: StorageGetEvent.type,
      trace,
    });

    const binding = this.storage.get(resource.identifier);
    if (!binding) throw new ResourceNotFoundError(resource);

    const res =
      resource.type === 'snapshot'
        ? new Snapshot({
            descriptor: resource,
            storage: this,
          })
        : resource.type === 'branch'
          ? new Branch({
              descriptor: resource,
              storage: this,
            })
          : new Database({
              descriptor: resource,
              storage: this,
            });

    this.logger?.info(
      `[${MemoryStorage.name}] [${operation.duration.toFixed(2)}ms] retrieved ${resource.name}`,
      {
        labels: {
          component_name: MemoryStorage.name,
          ...resource.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
        },
      },
    );

    this.events?.emit(
      StorageGetEvent.type,
      new StorageGetEvent({
        trace,
        resource,
      }),
    );

    return res;
  }

  public async getSize(
    resource: ResourceDescriptor,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<number> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: ResourceGetSizeEvent.type,
      trace,
    });

    const binding = this.storage.get(resource.identifier);
    if (!binding) throw new ResourceNotFoundError(resource);

    const res = await binding.getSize({ trace });

    this.logger?.info(
      `[${MemoryStorage.name}] [${operation.duration.toFixed(2)}ms] retrieved size of ${resource.name}`,
      {
        labels: {
          component_name: MemoryStorage.name,
          ...resource.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
        },
      },
    );

    this.events?.emit(
      ResourceGetSizeEvent.type,
      new ResourceGetSizeEvent({
        trace,
        resource,
      }),
    );

    return res;
  }

  public async getHash(
    resource: ResourceDescriptor,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<string> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: ResourceGetHashEvent.type,
      trace,
    });

    const binding = this.storage.get(resource.identifier);
    if (!binding) throw new ResourceNotFoundError(resource);

    const res = await binding.getHash({ trace });

    this.logger?.info(
      `[${MemoryStorage.name}] [${operation.duration.toFixed(2)}ms] retrieved hash of ${resource.name}`,
      {
        labels: {
          component_name: MemoryStorage.name,
          ...resource.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
        },
      },
    );

    this.events?.emit(
      ResourceGetHashEvent.type,
      new ResourceGetHashEvent({
        trace,
        resource,
      }),
    );

    return res;
  }

  public async getContents(
    resource: ResourceDescriptor,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<Uint8Array> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: ResourceGetContentsEvent.type,
      trace,
    });

    const binding = this.storage.get(resource.identifier);
    if (!binding) throw new ResourceNotFoundError(resource);

    const res = await binding.getContents({ trace });

    this.logger?.info(
      `[${MemoryStorage.name}] [${operation.duration.toFixed(2)}ms] retrieved contents of ${resource.name}`,
      {
        labels: {
          component_name: MemoryStorage.name,
          ...resource.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
        },
      },
    );

    this.events?.emit(
      ResourceGetContentsEvent.type,
      new ResourceGetContentsEvent({
        trace,
        resource,
      }),
    );

    return res;
  }

  public async setContents(
    resource: ResourceDescriptor,
    contents: Uint8Array,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: ResourceSetContentsEvent.type,
      trace,
    });

    const binding = this.storage.get(resource.identifier);
    if (!binding) throw new ResourceNotFoundError(resource);

    await binding.setContents(contents, { trace });

    this.logger?.info(
      `[${MemoryStorage.name}] [${operation.duration.toFixed(2)}ms] set contents of ${resource.name}`,
      {
        labels: {
          component_name: MemoryStorage.name,
          ...resource.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
        },
      },
    );

    this.events?.emit(
      ResourceSetContentsEvent.type,
      new ResourceSetContentsEvent({
        trace,
        resource,
      }),
    );
  }

  public async query<T extends Array<Row>>(
    resource: ResourceDescriptor,
    query: Query,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<StatementResult<T>> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: ResourceQueryEvent.type,
      trace,
    });

    const binding = this.storage.get(resource.identifier);
    if (!binding) throw new ResourceNotFoundError(resource);

    const result = await binding.query(query, {
      trace,
    });

    this.logger?.info(
      `[${MemoryStorage.name}] [${operation.duration.toFixed(2)}ms] queried ${resource.name}`,
      {
        labels: {
          component_name: MemoryStorage.name,
          ...resource.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
        },
      },
    );

    this.events?.emit(
      ResourceQueryEvent.type,
      new ResourceQueryEvent({
        trace,
        resource,
        query,
      }),
    );

    return result as StatementResult<T>;
  }

  // biome-ignore lint/suspicious/useAwait: Intentional.
  public async free(
    resource: ResourceDescriptor,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: StorageFreeEvent.type,
      trace,
    });

    // Since the reason for freeing a Resource is to free up memory but the
    // `MemoryStorage` instance is managed entirely in-memory, we don't need
    // to do anything here.

    this.logger?.info(
      `[${MemoryStorage.name}] [${operation.duration.toFixed(2)}ms] freed ${resource.name}`,
      {
        labels: {
          component_name: MemoryStorage.name,
          ...resource.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
        },
      },
    );

    this.events?.emit(
      StorageFreeEvent.type,
      new StorageFreeEvent({
        trace,
        resource,
      }),
    );
  }

  public async delete(
    resource: ResourceDescriptor,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: StorageDeleteEvent.type,
      trace,
    });

    const binding = this.storage.get(resource.identifier);

    // Check if the Resource exists.
    if (!binding) throw new ResourceNotFoundError(resource);

    // Close the `Binding` instance.
    await binding.close(opts);

    // Remove the `Binding` instance from the storage.
    this.storage.delete(resource.identifier);

    this.logger?.info(
      `[${MemoryStorage.name}] [${operation.duration.toFixed(2)}ms] deleted ${resource.name}`,
      {
        labels: {
          component_name: MemoryStorage.name,
          ...resource.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
        },
      },
    );

    this.events?.emit(
      StorageDeleteEvent.type,
      new StorageDeleteEvent({
        trace,
        resource,
      }),
    );
  }

  public async snapshot(
    source: DatabaseDescriptor,
    target: SnapshotDescriptor,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: ResourceSnapshotEvent.type,
      trace,
    });

    // Check if the source Resource exists.
    const sourceBinding = this.storage.get(source.identifier);
    if (!sourceBinding) throw new ResourceNotFoundError(source);

    // Check if the target Resource exists.
    if (this.storage.has(target.identifier)) throw new ResourceExistsError(target);

    // Get the contents of the source Resource.
    const sourceContents = await sourceBinding.getContents();

    // Create a `Binding` instance for the target Resource.
    const targetBinding = await this.driver.bind(target, sourceContents, {
      trace,
    });

    this.storage.set(target.identifier, targetBinding);

    this.logger?.info(
      `[${MemoryStorage.name}] [${operation.duration.toFixed(2)}ms] created ${target.name}`,
      {
        labels: {
          component_name: MemoryStorage.name,
          ...target.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
        },
      },
    );

    this.events?.emit(
      ResourceSnapshotEvent.type,
      new ResourceSnapshotEvent({
        trace,
        database: source,
        snapshot: target,
      }),
    );
  }

  public async restore(
    source: SnapshotDescriptor,
    target: DatabaseDescriptor,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: ResourceRestoreEvent.type,
      trace,
    });

    // Check if the source Resource exists.
    const sourceBinding = this.storage.get(source.identifier);
    if (!sourceBinding) throw new ResourceNotFoundError(source);

    // Check if the target Resource exists.
    const targetBinding = this.storage.get(target.identifier);
    if (!targetBinding) throw new ResourceNotFoundError(target);

    const sourceContents = await sourceBinding.getContents();
    await targetBinding.setContents(sourceContents);

    this.logger?.info(
      `[${MemoryStorage.name}] [${operation.duration.toFixed(2)}ms] restored ${source.name}`,
      {
        labels: {
          component_name: MemoryStorage.name,
          ...source.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
        },
      },
    );

    this.events?.emit(
      ResourceRestoreEvent.type,
      new ResourceRestoreEvent({
        trace,
        database: target,
        snapshot: source,
      }),
    );
  }

  public async branch(
    source: DatabaseDescriptor,
    target: BranchDescriptor,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: ResourceBranchEvent.type,
      trace,
    });

    // Check if the source Resource exists.
    const sourceBinding = this.storage.get(source.identifier);
    if (!sourceBinding) throw new ResourceNotFoundError(source);

    // Check if the target Resource exists.
    if (this.storage.has(target.identifier)) throw new ResourceExistsError(target);

    // Get the contents of the source Resource.
    const sourceContents = await sourceBinding.getContents();

    // Create a `Binding` instance for the target Resource.
    const targetBinding = await this.driver.bind(target, sourceContents, {
      trace,
    });

    this.storage.set(target.identifier, targetBinding);

    this.logger?.info(
      `[${MemoryStorage.name}] [${operation.duration.toFixed(2)}ms] created ${target.name}`,
      {
        labels: {
          component_name: MemoryStorage.name,
          ...target.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
        },
      },
    );

    this.events?.emit(
      ResourceBranchEvent.type,
      new ResourceBranchEvent({
        trace,
        database: source,
        branch: target,
      }),
    );
  }

  public async merge(
    source: BranchDescriptor,
    target: DatabaseDescriptor,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: ResourceMergeEvent.type,
      trace,
    });

    // Check if the source Resource exists.
    const sourceBinding = this.storage.get(source.identifier);
    if (!sourceBinding) throw new ResourceNotFoundError(source);

    // Check if the target Resource exists.
    const targetBinding = this.storage.get(target.identifier);
    if (!targetBinding) throw new ResourceNotFoundError(target);

    // Get the contents of the source Resource.
    const sourceContents = await sourceBinding.getContents();
    await targetBinding.setContents(sourceContents);

    // Update the target Resource in the storage.
    this.storage.set(target.identifier, targetBinding);

    this.logger?.info(
      `[${MemoryStorage.name}] [${operation.duration.toFixed(2)}ms] merged ${source.name}`,
      {
        labels: {
          component_name: MemoryStorage.name,
          ...source.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
        },
      },
    );

    this.events?.emit(
      ResourceMergeEvent.type,
      new ResourceMergeEvent({
        trace,
        database: target,
        branch: source,
      }),
    );
  }
}
