import {
  type Binding,
  type Driver,
  type EventEmitter,
  type EventMap,
  type Logger,
  Operation,
  type Query,
  Resource,
  ResourceExistsError,
  ResourceGetContentsEvent,
  ResourceGetHashEvent,
  ResourceGetSizeEvent,
  ResourceNotFoundError,
  ResourceQueryEvent,
  ResourceSetContentsEvent,
  type Row,
  Selector,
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
      `[${MemoryStorage.name}] [${operation.duration.toFixed(2)}ms] started ${MemoryStorage.name} instance`,
      {
        labels: {
          component_name: MemoryStorage.name,
        },
        metadata: {
          trace_id: trace,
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
        .map((key) => Selector.fromKey(key))
        .map((selector) => this.free(selector, opts)),
    );

    this.logger?.info(
      `[${MemoryStorage.name}] [${operation.duration.toFixed(2)}ms] stopped ${MemoryStorage.name} instance`,
      {
        labels: {
          component_name: MemoryStorage.name,
        },
        metadata: {
          trace_id: trace,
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

  public async create(
    selector: Selector,
    contents: Uint8Array | Selector,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<Resource> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: StorageCreateEvent.type,
      trace,
    });

    // Check if the Resource already exists.
    if (this.storage.has(selector.key)) throw new ResourceExistsError(selector);

    const binaryContents =
      contents instanceof Uint8Array
        ? contents
        : await this.getContents(contents, { trace });

    // Create a `Binding` instance for the Resource.
    const binding = await this.driver.bind(selector, binaryContents, {
      trace,
    });

    // Add the `Binding` instance to the storage.
    this.storage.set(selector.key, binding);

    const resource = new Resource({
      selector,
      storage: this,
    });

    this.logger?.info(
      `[${MemoryStorage.name}] [${operation.duration.toFixed(2)}ms] created ${selector.name}`,
      {
        labels: {
          component_name: MemoryStorage.name,
          resource_key: selector.key,
        },
        metadata: {
          trace_id: trace,
        },
      },
    );

    this.events?.emit(
      StorageCreateEvent.type,
      new StorageCreateEvent({
        trace,
        resource: selector,
      }),
    );

    return resource;
  }

  // biome-ignore lint/complexity/noExcessiveCognitiveComplexity: Negligible.
  // biome-ignore lint/suspicious/useAwait: Intentional.
  public async list(opts?: {
    parent?: Selector | null | undefined;
    trace?: Trace | null | undefined;
  }): Promise<Array<Selector>> {
    const trace = opts?.trace ?? crypto.randomUUID();

    const results = new Array<Selector>();

    for (const key of this.storage.keys()) {
      const selector = Selector.fromKey(key);
      if (opts?.parent?.key !== selector.parent?.key) continue;

      results.push(selector);
    }

    this.events?.emit(
      StorageListEvent.type,
      new StorageListEvent({
        trace,
        parent: opts?.parent ?? null,
        results: results.length,
      }),
    );

    return results;
  }

  // biome-ignore lint/suspicious/useAwait: Intentional.
  public async has(
    selector: Selector,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<boolean> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: StorageHasEvent.type,
      trace,
    });

    const res = this.storage.has(selector.key);

    this.logger?.info(
      `[${MemoryStorage.name}] [${operation.duration.toFixed(2)}ms] checked if ${selector.name} exists`,
      {
        labels: {
          component_name: MemoryStorage.name,
          resource_key: selector.key,
        },
        metadata: {
          trace_id: trace,
        },
      },
    );

    this.events?.emit(
      StorageHasEvent.type,
      new StorageHasEvent({
        trace,
        resource: selector,
      }),
    );

    return res;
  }

  // biome-ignore lint/suspicious/useAwait: Intentional.
  public async get(
    selector: Selector,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<Resource> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: StorageGetEvent.type,
      trace,
    });

    const binding = this.storage.get(selector.key);
    if (!binding) throw new ResourceNotFoundError(selector);

    const res = new Resource({
      selector,
      storage: this,
    });

    this.logger?.info(
      `[${MemoryStorage.name}] [${operation.duration.toFixed(2)}ms] retrieved ${selector.name}`,
      {
        labels: {
          component_name: MemoryStorage.name,
          resource_key: selector.key,
        },
        metadata: {
          trace_id: trace,
        },
      },
    );

    this.events?.emit(
      StorageGetEvent.type,
      new StorageGetEvent({
        trace,
        resource: selector,
      }),
    );

    return res;
  }

  public async getSize(
    selector: Selector,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<number> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: ResourceGetSizeEvent.type,
      trace,
    });

    const binding = this.storage.get(selector.key);
    if (!binding) throw new ResourceNotFoundError(selector);

    const res = await binding.getSize({ trace });

    this.logger?.info(
      `[${MemoryStorage.name}] [${operation.duration.toFixed(2)}ms] retrieved size of ${selector.name}`,
      {
        labels: {
          component_name: MemoryStorage.name,
          resource_key: selector.key,
        },
        metadata: {
          trace_id: trace,
        },
      },
    );

    this.events?.emit(
      ResourceGetSizeEvent.type,
      new ResourceGetSizeEvent({
        trace,
        resource: selector,
      }),
    );

    return res;
  }

  public async getHash(
    selector: Selector,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<string> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: ResourceGetHashEvent.type,
      trace,
    });

    const binding = this.storage.get(selector.key);
    if (!binding) throw new ResourceNotFoundError(selector);

    const res = await binding.getHash({ trace });

    this.logger?.info(
      `[${MemoryStorage.name}] [${operation.duration.toFixed(2)}ms] retrieved hash of ${selector.name}`,
      {
        labels: {
          component_name: MemoryStorage.name,
          resource_key: selector.key,
        },
        metadata: {
          trace_id: trace,
        },
      },
    );

    this.events?.emit(
      ResourceGetHashEvent.type,
      new ResourceGetHashEvent({
        trace,
        resource: selector,
      }),
    );

    return res;
  }

  public async getContents(
    selector: Selector,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<Uint8Array> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: ResourceGetContentsEvent.type,
      trace,
    });

    const binding = this.storage.get(selector.key);
    if (!binding) throw new ResourceNotFoundError(selector);

    const res = await binding.getContents({ trace });

    this.logger?.info(
      `[${MemoryStorage.name}] [${operation.duration.toFixed(2)}ms] retrieved contents of ${selector.name}`,
      {
        labels: {
          component_name: MemoryStorage.name,
          resource_key: selector.key,
        },
        metadata: {
          trace_id: trace,
        },
      },
    );

    this.events?.emit(
      ResourceGetContentsEvent.type,
      new ResourceGetContentsEvent({
        trace,
        resource: selector,
      }),
    );

    return res;
  }

  public async setContents(
    selector: Selector,
    contents: Uint8Array | Selector,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: ResourceSetContentsEvent.type,
      trace,
    });

    const binding = this.storage.get(selector.key);
    if (!binding) throw new ResourceNotFoundError(selector);

    const binaryContents =
      contents instanceof Uint8Array
        ? contents
        : await this.getContents(contents, { trace });

    await binding.setContents(binaryContents, { trace });

    this.logger?.info(
      `[${MemoryStorage.name}] [${operation.duration.toFixed(2)}ms] updated contents of ${selector.name}`,
      {
        labels: {
          component_name: MemoryStorage.name,
          resource_key: selector.key,
        },
        metadata: {
          trace_id: trace,
        },
      },
    );

    this.events?.emit(
      ResourceSetContentsEvent.type,
      new ResourceSetContentsEvent({
        trace,
        resource: selector,
      }),
    );
  }

  public async query<T extends Array<Row>>(
    selector: Selector,
    query: Query,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<StatementResult<T>> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: ResourceQueryEvent.type,
      trace,
    });

    const binding = this.storage.get(selector.key);
    if (!binding) throw new ResourceNotFoundError(selector);

    const result = await binding.query(query, {
      trace,
    });

    this.logger?.info(
      `[${MemoryStorage.name}] [${operation.duration.toFixed(2)}ms] queried ${selector.name}`,
      {
        labels: {
          component_name: MemoryStorage.name,
          resource_key: selector.key,
        },
        metadata: {
          trace_id: trace,
        },
      },
    );

    this.events?.emit(
      ResourceQueryEvent.type,
      new ResourceQueryEvent({
        trace,
        resource: selector,
        query,
      }),
    );

    return result as StatementResult<T>;
  }

  // biome-ignore lint/suspicious/useAwait: Intentional.
  public async free(
    selector: Selector,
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
      `[${MemoryStorage.name}] [${operation.duration.toFixed(2)}ms] freed ${selector.name}`,
      {
        labels: {
          component_name: MemoryStorage.name,
          resource_key: selector.key,
        },
        metadata: {
          trace_id: trace,
        },
      },
    );

    this.events?.emit(
      StorageFreeEvent.type,
      new StorageFreeEvent({
        trace,
        resource: selector,
      }),
    );
  }

  public async delete(
    selector: Selector,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: StorageDeleteEvent.type,
      trace,
    });

    const binding = this.storage.get(selector.key);

    // Check if the Resource exists.
    if (!binding) throw new ResourceNotFoundError(selector);

    // Close the `Binding` instance.
    await binding.close(opts);

    // Remove the `Binding` instance from the storage.
    this.storage.delete(selector.key);

    this.logger?.info(
      `[${MemoryStorage.name}] [${operation.duration.toFixed(2)}ms] deleted ${selector.name}`,
      {
        labels: {
          component_name: MemoryStorage.name,
          resource_key: selector.key,
        },
        metadata: {
          trace_id: trace,
        },
      },
    );

    this.events?.emit(
      StorageDeleteEvent.type,
      new StorageDeleteEvent({
        trace,
        resource: selector,
      }),
    );
  }
}
