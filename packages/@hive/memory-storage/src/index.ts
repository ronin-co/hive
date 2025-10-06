import type { Connection } from '@hive/sdk/connection';
import { Database, type DatabaseMetadata } from '@hive/sdk/database';
import type { Driver } from '@hive/sdk/driver';
import { ResourceExistsError, ResourceNotFoundError } from '@hive/sdk/errors';
import {
  type EventEmitter,
  type EventMap,
  ResourceGetContentsEvent,
  ResourceGetMetadataEvent,
  ResourceSetContentsEvent,
  ResourceTransactionEvent,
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
import { type InstanceFor, type MetadataFor, Selector } from '@hive/sdk/selector';
import { SQLITE_FIXTURE } from '@hive/sdk/sqlite';
import {
  type CreateResourceOptions,
  Storage,
  type StorageStartOptions,
} from '@hive/sdk/storage';
import {
  isWrite,
  type RowObject,
  type RowValues,
  type Transaction,
  type TransactionResult,
} from '@hive/sdk/transaction';
import { ByteStream, byteStreamToBinary } from '@hive/streams';

export class MemoryStorage extends Storage {
  public static readonly name = 'memory-storage';

  /**
   * Runtime-specific implementation of SQLite.
   */
  private driver: Driver | null = null;

  /**
   * EventEmitter instance to use for emitting events.
   *
   * @default null
   */
  private events: EventEmitter<EventMap> | null = null;

  /**
   * Logger instance to use for logging.
   *
   * @default null
   */
  private logger: Logger | null = null;

  /**
   * Map containing all existing Resources, their metadata and for Databases,
   * also their `Connection` instance.
   */
  private readonly resources = new Map<
    string,
    {
      resource: Database | Namespace;
      metadata: DatabaseMetadata | NamespaceMetadata;
      connection: Connection | null;
    }
  >();

  public start(
    opts: Omit<StorageStartOptions, 'logger' | 'onError'> & {
      logger?: StorageStartOptions['logger'] | null | undefined;
      onError?: StorageStartOptions['onError'] | null | undefined;
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<this> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: StorageStartEvent.type,
      trace,
    });

    if (!opts.driver)
      throw new Error(
        'A Driver instance is required by the MemoryStorage. Please provide it when initializing the Hive instance.',
      );

    if (!opts.events)
      throw new Error(
        'An EventEmitter instance is required by the MemoryStorage. Please provide it when initializing the Hive instance.',
      );

    this.driver = opts.driver;
    this.events = opts.events;
    this.logger = opts.logger ?? null;

    this.logger?.info('initialized storage instance', {
      module: MemoryStorage.name,
      trace: trace,
      dur: formatDuration(operation.duration),
    });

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
      Array.from(this.resources.values()).map(
        (resource) => resource.connection?.close() ?? Promise.resolve(),
      ),
    );

    this.logger?.info('closed storage instance', {
      module: MemoryStorage.name,
      trace: trace,
      dur: formatDuration(operation.duration),
    });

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
    opts?: CreateResourceOptions<S>,
  ): Promise<{
    resource: InstanceFor<S>;
    metadata: MetadataFor<S>;
  }> {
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

    switch (selector.type) {
      case 'database':
      case 'snapshot':
      case 'branch': {
        const contents =
          (opts as CreateResourceOptions<Selector<'database' | 'snapshot' | 'branch'>>)
            ?.contents ?? null;

        const binary =
          contents instanceof Uint8Array
            ? contents
            : contents instanceof ByteStream
              ? await byteStreamToBinary(contents)
              : contents instanceof Selector
                ? await this.getContents(contents, { trace, emit: false })
                    .then((res) => res.contents)
                    .then(byteStreamToBinary)
                : SQLITE_FIXTURE;

        const metadata = {
          key: selector.key,
          type: selector.type,
          parent: selector.parent?.key ?? null,
          size: binary.length,
          indexedAt: new Date(),
          createdAt: new Date(),
          modifiedAt: null,
        } satisfies DatabaseMetadata;

        const resource =
          selector instanceof Database
            ? (selector as unknown as InstanceFor<S>)
            : (new Database({
                type: selector.type,
                id: selector.id,
                parent: selector.parent as Selector<'namespace' | 'database'>,
                storage: this,
              }) as InstanceFor<S>);

        // Assign the `Storage` instance to the Resource.
        resource.storage = this;

        // Register the Database and its metadata.
        this.resources.set(selector.key, {
          resource: resource as Database,
          metadata,
          connection: await this.driver!.open(binary, { trace }),
        });

        this.logger?.info('created resource', {
          module: MemoryStorage.name,
          resource: selector.key,
          trace: trace,
          dur: formatDuration(operation.duration),
        });

        if (emit)
          this.events?.emit(
            StorageCreateEvent.type,
            new StorageCreateEvent({
              trace,
              resource: selector,
            }),
          );

        return {
          resource: resource as InstanceFor<S>,
          metadata: metadata as MetadataFor<S>,
        };
      }

      case 'namespace': {
        const metadata = {
          key: selector.key,
          type: selector.type as 'namespace',
          parent: selector.parent?.key ?? null,
          indexedAt: new Date(),
          createdAt: new Date(),
          modifiedAt: null,
        } satisfies NamespaceMetadata;

        const resource =
          selector instanceof Namespace
            ? (selector as unknown as InstanceFor<S>)
            : (new Namespace({
                id: selector.id,
                parent: selector.parent as Selector<'namespace'>,
                storage: this,
              }) as InstanceFor<S>);

        // Assign the `Storage` instance to the Resource.
        resource.storage = this;

        // Register the Namespace and its metadata.
        this.resources.set(selector.key, {
          resource: resource as Namespace,
          metadata,
          connection: null,
        });

        this.logger?.info('created resource', {
          module: MemoryStorage.name,
          resource: selector.key,
          trace: trace,
          dur: formatDuration(operation.duration),
        });

        if (emit)
          this.events?.emit(
            StorageCreateEvent.type,
            new StorageCreateEvent({
              trace,
              resource: selector,
            }),
          );

        return {
          resource: resource as InstanceFor<S>,
          metadata: metadata as MetadataFor<S>,
        };
      }
    }
  }

  public async list(opts?: {
    parent?: Selector<'namespace' | 'database'> | null | undefined;
    trace?: Trace | null | undefined;
    emit?: boolean | null | undefined;
  }): Promise<Array<DatabaseMetadata | NamespaceMetadata>> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const results: Array<DatabaseMetadata | NamespaceMetadata> = [];

    const parent = opts?.parent;

    // Check if the parent Resource exists.
    if (parent && !(await this.has(parent, { trace })))
      throw new ResourceNotFoundError(parent);

    for (const { resource, metadata } of this.resources.values()) {
      if ((parent?.key ?? null) !== (resource.parent?.key ?? null)) continue;

      results.push(metadata);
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

    this.logger?.info('checked resource', {
      module: MemoryStorage.name,
      resource: selector.key,
      trace: trace,
      dur: formatDuration(operation.duration),
    });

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
  ): Promise<{ resource: InstanceFor<S>; metadata: MetadataFor<S> }> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: StorageGetEvent.type,
      trace,
    });

    const found = this.resources.get(selector.key);
    if (!found) throw new ResourceNotFoundError(selector);

    this.logger?.info('retrieved resource', {
      module: MemoryStorage.name,
      resource: selector.key,
      trace: trace,
      dur: formatDuration(operation.duration),
    });

    if (emit)
      this.events?.emit(
        StorageGetEvent.type,
        new StorageGetEvent({
          trace,
          resource: selector,
        }),
      );

    return {
      resource: found.resource as InstanceFor<S>,
      metadata: found.metadata as MetadataFor<S>,
    };
  }

  public async getMetadata<const S extends Selector>(
    selector: S,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<MetadataFor<S>> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: ResourceGetMetadataEvent.type,
      trace,
    });

    const found = this.resources.get(selector.key);
    if (!found) throw new ResourceNotFoundError(selector);

    this.logger?.info('retrieved resource metadata', {
      module: MemoryStorage.name,
      resource: selector.key,
      trace: trace,
      dur: formatDuration(operation.duration),
    });

    if (emit)
      this.events?.emit(
        ResourceGetMetadataEvent.type,
        new ResourceGetMetadataEvent({
          trace,
          resource: selector,
        }),
      );

    return found.metadata as MetadataFor<S>;
  }

  public async getContents(
    selector: Selector<'database' | 'snapshot' | 'branch'>,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<{
    contents: ByteStream;
    metadata: DatabaseMetadata;
  }> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: ResourceGetContentsEvent.type,
      trace,
    });

    const found = this.resources.get(selector.key);
    if (!found) throw new ResourceNotFoundError(selector);

    const res = await found.connection!.getContents();

    this.logger?.info('retrieved resource contents', {
      module: MemoryStorage.name,
      resource: selector.key,
      trace: trace,
      dur: formatDuration(operation.duration),
      size: res?.length.toString(),
    });

    if (emit)
      this.events?.emit(
        ResourceGetContentsEvent.type,
        new ResourceGetContentsEvent({
          trace,
          resource: selector,
        }),
      );

    return {
      contents: res,
      metadata: found.metadata as DatabaseMetadata,
    };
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

    const found = this.resources.get(selector.key);
    if (!found) throw new ResourceNotFoundError(selector);

    const binary =
      contents instanceof Uint8Array
        ? contents
        : contents instanceof ByteStream
          ? await byteStreamToBinary(contents)
          : await this.getContents(contents, { trace, emit: false })
              .then((res) => res.contents)
              .then(byteStreamToBinary);

    // Create a new `Connection` instance from the provided contents.
    const connection = await this.driver!.open(binary, { trace });

    // Close the previous `Connection`.
    await found.connection!.close();

    // Store the new `Connection`.
    found.connection = connection;

    // Update metadata to reflect new contents.
    (found.metadata as DatabaseMetadata).modifiedAt = new Date();
    (found.metadata as DatabaseMetadata).size = binary.length;

    this.logger?.info('updated resource contents', {
      module: MemoryStorage.name,
      resource: selector.key,
      trace: trace,
      dur: formatDuration(operation.duration),
    });

    if (emit)
      this.events?.emit(
        ResourceSetContentsEvent.type,
        new ResourceSetContentsEvent({
          trace,
          resource: selector,
        }),
      );
  }

  public async query<
    T extends ReadonlyArray<RowObject | RowValues> = ReadonlyArray<RowObject | RowValues>,
  >(
    selector: Selector<'database' | 'snapshot' | 'branch'>,
    transaction: Transaction,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<TransactionResult<T>> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: ResourceTransactionEvent.type,
      trace,
    });

    const found = this.resources.get(selector.key);
    if (!found) throw new ResourceNotFoundError(selector);

    const result = await found.connection!.query<T>(transaction, {
      trace,
    });

    // If the Transaction modified the Resource, update its `modifiedAt` timestamp.
    if (transaction.statements.some(isWrite)) found.metadata.modifiedAt = new Date();

    this.logger?.info('applied transaction', {
      module: MemoryStorage.name,
      resource: selector.key,
      trace: trace,
      dur: formatDuration(operation.duration),
    });

    if (emit)
      this.events?.emit(
        ResourceTransactionEvent.type,
        new ResourceTransactionEvent({
          trace,
          resource: selector,
          transaction,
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

    this.logger?.info('freed resource', {
      module: MemoryStorage.name,
      resource: selector.key,
      trace: trace,
      dur: formatDuration(operation.duration),
    });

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

    const found = this.resources.get(selector.key);
    if (!found) throw new ResourceNotFoundError(selector);

    // Recursively delete all child Resources first to avoid leaving
    // orphaned children in case of interruptions.
    const children = Array.from(this.resources.values())
      .filter(({ metadata }) => (metadata.parent ?? null) === selector.key)
      .map(({ metadata }) => new Selector(metadata.key));

    await Promise.all(
      children.map((child) => this.delete(child, { trace, emit: false })),
    );

    // If a `Connection` is open for the Resource, close it.
    if (found.connection) await found.connection.close();

    // Remove the Resource and its metadata from the storage.
    this.resources.delete(selector.key);

    this.logger?.info('deleted resource', {
      module: MemoryStorage.name,
      resource: selector.key,
      trace: trace,
      dur: formatDuration(operation.duration),
    });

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
