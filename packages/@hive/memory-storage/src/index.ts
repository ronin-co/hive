import { Connection } from '@hive/sdk/connection';
import { Database, type DatabaseMetadata } from '@hive/sdk/database';
import type { Driver } from '@hive/sdk/driver';
import { ResourceExistsError, ResourceNotFoundError } from '@hive/sdk/errors';
import {
  type EventEmitter,
  type EventMap,
  ResourceGetContentsEvent,
  ResourceGetMetadataEvent,
  ResourceGetSizeEvent,
  ResourceQueryEvent,
  ResourceSetContentsEvent,
  ResourceSetMetadataEvent,
  StorageCreateEvent,
  StorageDeleteEvent,
  StorageFreeEvent,
  StorageGetEvent,
  StorageHasEvent,
  StorageListEvent,
  StorageStartEvent,
  StorageStopEvent,
} from '@hive/sdk/events';
import { formatDuration } from '@hive/sdk/format';
import type { Logger } from '@hive/sdk/logger';
import { Namespace, type NamespaceMetadata } from '@hive/sdk/namespace';
import { Operation, type Trace } from '@hive/sdk/operation';
import type { Query, QueryResult, Row } from '@hive/sdk/query';
import {
  type InstanceFor,
  type MetadataFor,
  type ReturnedMetadataFor,
  Selector,
} from '@hive/sdk/selector';
import { SQLITE_FIXTURE } from '@hive/sdk/sqlite';
import { Storage } from '@hive/sdk/storage';
import { ByteStream, byteStreamToBinary } from '@hive/streams';

/**
 * Symbol representing a Namespace in the internal in-memory storage.
 */
const NAMESPACE_SYMBOL = Symbol('namespace');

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
   * Map keeping track of all `Connection` instances for created Databases and a Symbol for the Namespace.
   */
  private readonly resources: Map<string, Connection | typeof NAMESPACE_SYMBOL>;

  /**
   * Map keeping track of the metadata of all created Resources.
   */
  private readonly metadata: Map<
    string,
    NamespaceMetadata | Omit<DatabaseMetadata, 'size'>
  >;

  constructor(config: MemoryStorageConfig) {
    super();

    this.driver = config.driver;
    this.events = config.events ?? null;
    this.logger = config.logger ?? null;

    this.resources = new Map<string, Connection | typeof NAMESPACE_SYMBOL>();
    this.metadata = new Map<string, NamespaceMetadata | DatabaseMetadata>();
  }

  public start(opts?: {
    trace?: Trace | null | undefined;
    emit?: boolean | null | undefined;
  }): Promise<this> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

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

    if (emit)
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
    emit?: boolean | null | undefined;
  }): Promise<this> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: StorageStopEvent.type,
      trace,
    });

    await Promise.all(
      Array.from(this.resources.values()).map((resource) =>
        resource instanceof Connection ? resource.close() : Promise.resolve(),
      ),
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

    if (emit)
      this.events?.emit(
        StorageStopEvent.type,
        new StorageStopEvent({
          trace,
        }),
      );

    return this;
  }

  public async create<const S extends Selector>(
    selector: S,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
      checkParent?: boolean | null | undefined;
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
    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;
    const checkParent = opts?.checkParent ?? true;

    const operation = new Operation({
      type: StorageCreateEvent.type,
      trace,
    });

    // If the Resource has a parent, check if the parent exists.
    if (checkParent && selector.parent && !this.resources.has(selector.parent.key))
      throw new ResourceNotFoundError(selector.parent);

    // Check if the Resource already exists.
    if (this.resources.has(selector.key)) throw new ResourceExistsError(selector);

    if (selector.type === 'namespace') {
      const metadata = opts?.metadata ?? null;

      // Register the Namespace and its metadata.
      this.resources.set(selector.key, NAMESPACE_SYMBOL);
      this.metadata.set(selector.key, metadata ?? {});
    } else {
      const contents =
        (
          opts as {
            contents?:
              | ByteStream
              | Uint8Array
              | Database<'database' | 'branch' | 'snapshot'>
              | null
              | undefined;
          }
        )?.contents ?? null;

      const binary =
        contents instanceof Uint8Array
          ? contents
          : contents instanceof ByteStream
            ? await byteStreamToBinary(contents)
            : contents instanceof Selector
              ? await this.getContents(contents, { trace }).then(byteStreamToBinary)
              : SQLITE_FIXTURE;

      const metadata =
        opts?.metadata ??
        (contents instanceof Selector
          ? await this.getMetadata(
              contents as Selector<'database' | 'snapshot' | 'branch'>,
              {
                trace,
              },
            )
          : {});

      // Create a `Connection` instance for the Resource.
      const connection = await this.driver.open(binary, {
        trace,
      });

      // Register the Database and its metadata.
      this.resources.set(selector.key, connection);
      this.metadata.set(selector.key, metadata);
    }

    const res =
      selector instanceof Namespace
        ? (selector as Namespace)
        : selector.type === 'namespace'
          ? new Namespace({
              id: selector.id,
              parent: selector.parent as Selector<'namespace'>,
              storage: this,
            })
          : selector instanceof Database
            ? (selector as Database)
            : new Database({
                type: selector.type,
                id: selector.id,
                parent: selector.parent as Selector<'namespace' | 'database'>,
                storage: this,
              });

    // Assign the `Storage` instance to the Resource.
    res.storage = this;

    this.logger?.info(
      `[${MemoryStorage.name}] [${formatDuration(operation.duration)}] created ${selector.name}`,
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

    if (emit)
      this.events?.emit(
        StorageCreateEvent.type,
        new StorageCreateEvent({
          trace,
          resource: selector,
        }),
      );

    return res as InstanceFor<S>;
  }

  public async list(opts?: {
    parent?: Selector<'namespace' | 'database'> | null | undefined;
    trace?: Trace | null | undefined;
    emit?: boolean | null | undefined;
  }): Promise<Array<Selector>> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const results: Array<Selector> = [];

    const parent = opts?.parent;

    // Check if the parent Resource exists.
    if (parent && !(await this.has(parent, { trace })))
      throw new ResourceNotFoundError(parent);

    for (const key of this.resources.keys()) {
      const selector = new Selector(key);
      if ((parent?.key ?? null) !== (selector.parent?.key ?? null)) continue;

      results.push(selector);
    }

    if (emit)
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

  public async has(
    selector: Selector,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<boolean> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: StorageHasEvent.type,
      trace,
    });

    const res = this.resources.has(selector.key);

    this.logger?.info(
      `[${MemoryStorage.name}] [${formatDuration(operation.duration)}] checked if ${selector.name} exists`,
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

    if (emit)
      this.events?.emit(
        StorageHasEvent.type,
        new StorageHasEvent({
          trace,
          resource: selector,
        }),
      );

    return res;
  }

  public async get<const S extends Selector>(
    selector: S,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<InstanceFor<S>> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: StorageGetEvent.type,
      trace,
    });

    const connection = this.resources.has(selector.key);
    if (!connection) throw new ResourceNotFoundError(selector);

    const res =
      selector instanceof Namespace
        ? (selector as Namespace)
        : selector.type === 'namespace'
          ? new Namespace({
              id: selector.id,
              parent: selector.parent as Selector<'namespace'>,
              storage: this,
            })
          : selector instanceof Database
            ? (selector as Database)
            : new Database({
                type: selector.type,
                id: selector.id,
                parent: selector.parent as Selector<'namespace' | 'database'>,
                storage: this,
              });

    // Assign the `Storage` instance to the Resource.
    res.storage = this;

    this.logger?.info(
      `[${MemoryStorage.name}] [${formatDuration(operation.duration)}] retrieved ${selector.name}`,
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

    if (emit)
      this.events?.emit(
        StorageGetEvent.type,
        new StorageGetEvent({
          trace,
          resource: selector,
        }),
      );

    return res as InstanceFor<S>;
  }

  public async getMetadata<const S extends Selector>(
    selector: S,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<ReturnedMetadataFor<S>> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: ResourceGetMetadataEvent.type,
      trace,
    });

    // Check if the Resource exists.
    const resource = this.resources.get(selector.key);
    if (!resource) throw new ResourceNotFoundError(selector);

    const metadata =
      resource instanceof Connection
        ? {
            ...this.metadata.get(selector.key),
            size: await resource.getSize(),
          }
        : this.metadata.get(selector.key);

    this.logger?.info(
      `[${MemoryStorage.name}] [${formatDuration(operation.duration)}] retrieved metadata of ${selector.name}`,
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

    if (emit)
      this.events?.emit(
        ResourceGetMetadataEvent.type,
        new ResourceGetMetadataEvent({
          trace,
          resource: selector,
        }),
      );

    return metadata as ReturnedMetadataFor<S>;
  }

  public async setMetadata<const S extends Selector>(
    selector: S,
    metadata: MetadataFor<S>,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<ReturnedMetadataFor<S>> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: ResourceSetMetadataEvent.type,
      trace,
    });

    // Check if the Resource exists.
    const resource = this.resources.get(selector.key);
    if (!resource) throw new ResourceNotFoundError(selector);

    const current = this.metadata.get(selector.key) as S['type'] extends 'namespace'
      ? NamespaceMetadata
      : DatabaseMetadata;

    if (!current) throw new ResourceNotFoundError(selector);

    const updated =
      selector.type === 'namespace'
        ? metadata
        : {
            ...metadata,
            size: undefined,
          };

    this.metadata.set(selector.key, updated);

    const res =
      selector.type === 'namespace'
        ? updated
        : {
            ...updated,
            size: await this.getSize(
              selector as Selector<'database' | 'snapshot' | 'branch'>,
              {
                trace,
              },
            ),
          };

    this.logger?.info(
      `[${MemoryStorage.name}] [${formatDuration(operation.duration)}] updated metadata of ${selector.name}`,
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

    if (emit)
      this.events?.emit(
        ResourceSetMetadataEvent.type,
        new ResourceSetMetadataEvent({
          trace,
          resource: selector,
          metadata: res as MetadataFor<Selector>,
        }),
      );

    return res as ReturnedMetadataFor<S>;
  }

  public async getSize(
    selector: Selector<'database' | 'snapshot' | 'branch'>,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<number> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: ResourceGetSizeEvent.type,
      trace,
    });

    const connection = this.resources.get(selector.key) as Connection | null;
    if (!connection) throw new ResourceNotFoundError(selector);

    const res = await connection.getSize();

    this.logger?.info(
      `[${MemoryStorage.name}] [${formatDuration(operation.duration)}] retrieved size of ${selector.name}`,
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

    if (emit)
      this.events?.emit(
        ResourceGetSizeEvent.type,
        new ResourceGetSizeEvent({
          trace,
          resource: selector,
        }),
      );

    return res;
  }

  public async getContents(
    selector: Selector<'database' | 'snapshot' | 'branch'>,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<ByteStream> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: ResourceGetContentsEvent.type,
      trace,
    });

    const connection = this.resources.get(selector.key) as Connection | null;
    if (!connection) throw new ResourceNotFoundError(selector);

    const res = await connection.getContents();

    this.logger?.info(
      `[${MemoryStorage.name}] [${formatDuration(operation.duration)}] retrieved contents of ${selector.name}`,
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

    if (emit)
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
    selector: Selector<'database' | 'snapshot' | 'branch'>,
    contents: ByteStream | Uint8Array | Selector<'database' | 'snapshot' | 'branch'>,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: ResourceSetContentsEvent.type,
      trace,
    });

    const connection = this.resources.get(selector.key) as Connection | null;
    if (!connection) throw new ResourceNotFoundError(selector);

    const binary =
      contents instanceof Uint8Array
        ? contents
        : contents instanceof ByteStream
          ? await byteStreamToBinary(contents)
          : await this.getContents(contents, { trace }).then(byteStreamToBinary);

    const updated = await this.driver.open(binary, { trace });

    // Replace the existing `Connection` with the updated one.
    this.resources.set(selector.key, updated);

    // Close the previous `Connection`.
    await connection.close();

    this.logger?.info(
      `[${MemoryStorage.name}] [${formatDuration(operation.duration)}] updated contents of ${selector.name}`,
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

    if (emit)
      this.events?.emit(
        ResourceSetContentsEvent.type,
        new ResourceSetContentsEvent({
          trace,
          resource: selector,
        }),
      );
  }

  public async query<T extends ReadonlyArray<Row> = ReadonlyArray<Row>>(
    selector: Selector<'database' | 'snapshot' | 'branch'>,
    query: Query,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<QueryResult<T>> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: ResourceQueryEvent.type,
      trace,
    });

    const connection = this.resources.get(selector.key) as Connection | null;
    if (!connection) throw new ResourceNotFoundError(selector);

    const result = await connection.query<T>(query, {
      trace,
    });

    this.logger?.info(
      `[${MemoryStorage.name}] [${formatDuration(operation.duration)}] queried ${selector.name}`,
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

    if (emit)
      this.events?.emit(
        ResourceQueryEvent.type,
        new ResourceQueryEvent({
          trace,
          resource: selector,
          query,
        }),
      );

    return result;
  }

  public async free(
    selector: Selector,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: StorageFreeEvent.type,
      trace,
    });

    // Since the reason for freeing a Resource is to free up memory but the
    // `MemoryStorage` instance is managed entirely in-memory, we don't need
    // to do anything here.

    this.logger?.info(
      `[${MemoryStorage.name}] [${formatDuration(operation.duration)}] freed ${selector.name}`,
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

    if (emit)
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
      emit?: boolean | null | undefined;
    },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: StorageDeleteEvent.type,
      trace,
    });

    const resource = this.resources.get(selector.key);
    if (!resource) throw new ResourceNotFoundError(selector);

    // If the Resource is a Database, close the `Connection`.
    if (resource instanceof Connection) await resource.close();

    // Remove the Resource and its metadata from the storage.
    this.resources.delete(selector.key);
    this.metadata.delete(selector.key);

    this.logger?.info(
      `[${MemoryStorage.name}] [${formatDuration(operation.duration)}] deleted ${selector.name}`,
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

    if (emit)
      this.events?.emit(
        StorageDeleteEvent.type,
        new StorageDeleteEvent({
          trace,
          resource: selector,
        }),
      );
  }
}
