import {
  type Connection,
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
import { formatDuration } from '@sqlite-engine/sdk/format';
import { ByteStream, byteStreamToBinary } from '@sqlite-engine/streams';

export type MemoryStorageConfig = {
  /**dam
   * Driver to use for creating `Connection` instances for created Resources.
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
   * Driver to use for creating `Connection` instances for created Resources.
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
   * Map keeping track of all `Connection` instances for created Resources.
   */
  private readonly storage: Map<string, Connection>;

  constructor(config: MemoryStorageConfig) {
    super();

    this.driver = config.driver;
    this.events = config.events ?? null;
    this.logger = config.logger ?? null;

    this.storage = new Map<string, Connection>();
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
      `[${MemoryStorage.name}] [${formatDuration(operation.duration)}] started ${MemoryStorage.name} instance`,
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
      `[${MemoryStorage.name}] [${formatDuration(operation.duration)}] stopped ${MemoryStorage.name} instance`,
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
    selector: Selector | Resource,
    contents: ByteStream | Uint8Array | Selector | Resource,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<Resource> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: StorageCreateEvent.type,
      trace,
    });

    const resource = selector instanceof Resource ? selector.selector : selector;

    // Check if the Resource already exists.
    if (this.storage.has(resource.key)) throw new ResourceExistsError(resource);

    // If the Resource has a parent, check if the parent exists.
    if (resource.parent && !this.storage.has(resource.parent.key))
      throw new ResourceNotFoundError(resource.parent);

    const binary =
      contents instanceof Uint8Array
        ? contents
        : contents instanceof ByteStream
          ? await byteStreamToBinary(contents)
          : await this.getContents(contents, { trace }).then(byteStreamToBinary);

    // Create a `Connection` instance for the Resource.
    const connection = await this.driver.open(binary, {
      trace,
    });

    // Keep the `Connection` instance in memory.
    this.storage.set(resource.key, connection);

    const res = new Resource({
      selector: resource,
      storage: this,
    });

    this.logger?.info(
      `[${MemoryStorage.name}] [${formatDuration(operation.duration)}] created ${resource.name}`,
      {
        labels: {
          component_name: MemoryStorage.name,
          resource_key: resource.key,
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
        resource,
      }),
    );

    return res;
  }

  public async list(opts?: {
    parent?: Selector | Resource | null | undefined;
    trace?: Trace | null | undefined;
  }): Promise<Array<Selector>> {
    const trace = opts?.trace ?? crypto.randomUUID();

    const results = new Array<Selector>();

    const parent =
      opts?.parent instanceof Resource ? opts?.parent.selector : opts?.parent;

    // Check if the parent exists.
    if (parent && !(await this.has(parent, { trace })))
      throw new ResourceNotFoundError(parent);

    for (const key of this.storage.keys()) {
      const selector = Selector.fromKey(key);
      if ((parent?.key ?? null) !== (selector.parent?.key ?? null)) continue;

      results.push(selector);
    }

    this.events?.emit(
      StorageListEvent.type,
      new StorageListEvent({
        trace,
        parent: parent ?? null,
        results: results.length,
      }),
    );

    return results;
  }

  // biome-ignore lint/suspicious/useAwait: Intentional.
  public async has(
    selector: Selector | Resource,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<boolean> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: StorageHasEvent.type,
      trace,
    });

    const resource = selector instanceof Resource ? selector.selector : selector;

    const res = this.storage.has(resource.key);

    this.logger?.info(
      `[${MemoryStorage.name}] [${formatDuration(operation.duration)}] checked if ${resource.name} exists`,
      {
        labels: {
          component_name: MemoryStorage.name,
          resource_key: resource.key,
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
        resource,
      }),
    );

    return res;
  }

  // biome-ignore lint/suspicious/useAwait: Intentional.
  public async get(
    selector: Selector | Resource,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<Resource> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: StorageGetEvent.type,
      trace,
    });

    const resource = selector instanceof Resource ? selector.selector : selector;

    const connection = this.storage.get(resource.key);
    if (!connection) throw new ResourceNotFoundError(resource);

    const res = new Resource({
      selector: resource,
      storage: this,
    });

    this.logger?.info(
      `[${MemoryStorage.name}] [${formatDuration(operation.duration)}] retrieved ${resource.name}`,
      {
        labels: {
          component_name: MemoryStorage.name,
          resource_key: resource.key,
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
        resource,
      }),
    );

    return res;
  }

  public async getSize(
    selector: Selector | Resource,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<number> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: ResourceGetSizeEvent.type,
      trace,
    });

    const resource = selector instanceof Resource ? selector.selector : selector;

    const connection = this.storage.get(resource.key);
    if (!connection) throw new ResourceNotFoundError(resource);

    const res = await connection.getSize();

    this.logger?.info(
      `[${MemoryStorage.name}] [${formatDuration(operation.duration)}] retrieved size of ${resource.name}`,
      {
        labels: {
          component_name: MemoryStorage.name,
          resource_key: resource.key,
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
        resource,
      }),
    );

    return res;
  }

  public async getHash(
    selector: Selector | Resource,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<string> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: ResourceGetHashEvent.type,
      trace,
    });

    const resource = selector instanceof Resource ? selector.selector : selector;

    const connection = this.storage.get(resource.key);
    if (!connection) throw new ResourceNotFoundError(resource);

    const res = await connection.getHash();

    this.logger?.info(
      `[${MemoryStorage.name}] [${formatDuration(operation.duration)}] retrieved hash of ${resource.name}`,
      {
        labels: {
          component_name: MemoryStorage.name,
          resource_key: resource.key,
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
        resource,
      }),
    );

    return res;
  }

  public async getContents(
    selector: Selector | Resource,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<ByteStream> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: ResourceGetContentsEvent.type,
      trace,
    });

    const resource = selector instanceof Resource ? selector.selector : selector;

    const connection = this.storage.get(resource.key);
    if (!connection) throw new ResourceNotFoundError(resource);

    const res = await connection.getContents();

    this.logger?.info(
      `[${MemoryStorage.name}] [${formatDuration(operation.duration)}] retrieved contents of ${resource.name}`,
      {
        labels: {
          component_name: MemoryStorage.name,
          resource_key: resource.key,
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
        resource,
      }),
    );

    return res;
  }

  public async setContents(
    selector: Selector | Resource,
    contents: ByteStream | Uint8Array | Selector | Resource,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: ResourceSetContentsEvent.type,
      trace,
    });

    const resource = selector instanceof Resource ? selector.selector : selector;

    const connection = this.storage.get(resource.key);
    if (!connection) throw new ResourceNotFoundError(resource);

    const binary =
      contents instanceof Uint8Array
        ? contents
        : contents instanceof ByteStream
          ? await byteStreamToBinary(contents)
          : await this.getContents(contents, { trace }).then(byteStreamToBinary);

    const updated = await this.driver.open(binary, { trace });

    // Replace the existing `Connection` with the updated one.
    this.storage.set(resource.key, updated);

    // Close the previous `Connection`.
    await connection.close();

    this.logger?.info(
      `[${MemoryStorage.name}] [${formatDuration(operation.duration)}] updated contents of ${resource.name}`,
      {
        labels: {
          component_name: MemoryStorage.name,
          resource_key: resource.key,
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
        resource,
      }),
    );
  }

  public async query<T extends Array<Row>>(
    selector: Selector | Resource,
    query: Query,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<StatementResult<T>> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: ResourceQueryEvent.type,
      trace,
    });

    const resource = selector instanceof Resource ? selector.selector : selector;

    const connection = this.storage.get(resource.key);
    if (!connection) throw new ResourceNotFoundError(resource);

    const result = await connection.query(query, {
      trace,
    });

    this.logger?.info(
      `[${MemoryStorage.name}] [${formatDuration(operation.duration)}] queried ${resource.name}`,
      {
        labels: {
          component_name: MemoryStorage.name,
          resource_key: resource.key,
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
        resource,
        query,
      }),
    );

    return result as StatementResult<T>;
  }

  // biome-ignore lint/suspicious/useAwait: Intentional.
  public async free(
    selector: Selector | Resource,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: StorageFreeEvent.type,
      trace,
    });

    const resource = selector instanceof Resource ? selector.selector : selector;

    // Since the reason for freeing a Resource is to free up memory but the
    // `MemoryStorage` instance is managed entirely in-memory, we don't need
    // to do anything here.

    this.logger?.info(
      `[${MemoryStorage.name}] [${formatDuration(operation.duration)}] freed ${resource.name}`,
      {
        labels: {
          component_name: MemoryStorage.name,
          resource_key: resource.key,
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
        resource,
      }),
    );
  }

  public async delete(
    selector: Selector | Resource,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: StorageDeleteEvent.type,
      trace,
    });

    const resource = selector instanceof Resource ? selector.selector : selector;

    const connection = this.storage.get(resource.key);
    if (!connection) throw new ResourceNotFoundError(resource);

    // Close the `Connection`.
    await connection.close();

    // Remove the `Connection` from the storage.
    this.storage.delete(resource.key);

    this.logger?.info(
      `[${MemoryStorage.name}] [${formatDuration(operation.duration)}] deleted ${resource.name}`,
      {
        labels: {
          component_name: MemoryStorage.name,
          resource_key: resource.key,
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
        resource,
      }),
    );
  }
}
