import { createWriteStream } from 'node:fs';
import {
  access,
  constants,
  copyFile,
  mkdir,
  readdir,
  readFile,
  rename,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises';
import { resolve } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { ReadableStream as WebReadableStream } from 'node:stream/web';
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
import { formatBytes, formatDuration } from '@hive/sdk/format';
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
import { ByteStream, binaryToByteStream, trackProgress } from '@hive/streams';

const exists = (path: string) =>
  access(path, constants.F_OK)
    .then(() => true)
    .catch(() => false);

export type DiskStorageConfig = {
  /**
   * Path to the directory in which to persist state.
   *
   * Either an absolute path or a path relative to the current
   * working directory.
   */
  dir: string;
};

export class DiskStorage extends Storage {
  public static readonly name = 'disk-storage';

  /**
   * Absolute path to the directory in which to persist state.
   */
  public readonly dir: string;

  /**
   * Runtime-specific implementation of SQLite.
   */
  private driver: Driver | null = null;

  /**
   * EventEmitter instance to use for emitting events.
   */
  private events: EventEmitter<EventMap> | null = null;

  /**
   * Logger instance to use for logging.
   */
  private logger: Logger | null = null;

  /**
   * Map containing all pending operations per Resource.
   */
  private readonly pending = new Map<string, Array<Promise<unknown>>>();

  /**
   * Map keeping references to open Resources, their `Connection` (or `null` for
   * Namespaces) and their Metadata.
   */
  private readonly cache = new Map<
    string,
    {
      resource: Namespace | Database<'database' | 'snapshot' | 'branch'>;
      metadata: DatabaseMetadata | NamespaceMetadata;
      connection: Connection | null;
    }
  >();

  constructor(config: DiskStorageConfig) {
    super();

    this.dir = resolve(config.dir);
  }

  public async start(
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
        'A Driver instance is required by the DiskStorage. Please provide it when initializing the Hive instance.',
      );

    if (!opts.events)
      throw new Error(
        'An EventEmitter instance is required by the DiskStorage. Please provide it when initializing the Hive instance.',
      );

    this.driver = opts.driver;
    this.events = opts.events;
    this.logger = opts.logger ?? null;

    // Check if the configured directory exists and is accessible.
    await exists(this.dir)
      .then((exists) => {
        const operation = new Operation({
          trace,
        });

        if (!exists)
          return mkdir(this.dir, { recursive: true }).then(() => {
            this.logger?.info('prepared directory', {
              module: DiskStorage.name,
              trace: trace,
              dur: formatDuration(operation.duration),
              path: this.dir,
            });
          });
      })
      .catch((err) => {
        const error = new Error(
          `Unable to access or prepare configured directory \`${this.dir}\`: ${err instanceof Error ? err.message : String(err)}`,
        );

        throw error;
      });

    this.logger?.info('initialized storage instance', {
      module: DiskStorage.name,
      trace: trace,
      dur: formatDuration(operation.duration),
    });

    if (emit) this.events?.emit(StorageStartEvent.type, new StorageStartEvent({ trace }));

    return this;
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

    // Await all pending operations for all Resources.
    await Promise.all(this.pending.values());

    // Free all currently open Resources.
    for (const { resource } of this.cache.values())
      await this.free(resource, { trace, emit: false });

    this.logger?.info('closed storage instance', {
      module: DiskStorage.name,
      trace: trace,
      dur: formatDuration(operation.duration),
    });

    if (emit) this.events?.emit(StorageStopEvent.type, new StorageStopEvent({ trace }));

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

    // If a parent is provided, check if it exists.
    if (
      selector.parent &&
      !(await this.has(selector.parent, { trace, emit: false })) &&
      checkParent
    )
      throw new ResourceNotFoundError(selector.parent);

    // Check if the Resource already exists.
    if (await this.has(selector, { trace, emit: false }))
      throw new ResourceExistsError(selector);

    const dir = resolve(this.dir, selector.path);

    // Create the directory for the Resource.
    await mkdir(dir, { recursive: true });

    switch (selector.type) {
      case 'database':
      case 'snapshot':
      case 'branch': {
        const contents =
          (opts as CreateResourceOptions<Selector<'database' | 'snapshot' | 'branch'>>)
            ?.contents ?? SQLITE_FIXTURE;

        switch (true) {
          case contents instanceof ByteStream: {
            const metadata = {
              key: selector.key,
              type: selector.type,
              parent: selector.parent?.key ?? null,
              size: contents.length,
              indexedAt: new Date(),
              createdAt: new Date(),
              modifiedAt: null,
            } satisfies DatabaseMetadata;

            await Promise.all([
              await writeFile(resolve(dir, 'db.sqlite'), new Uint8Array()).then(() => {
                const writer = createWriteStream(resolve(dir, 'db.sqlite'));

                return pipeline(
                  Readable.fromWeb(contents.stream as unknown as WebReadableStream),
                  writer,
                );
              }),

              await writeFile(resolve(dir, 'metadata.json'), JSON.stringify(metadata)),
            ]);

            const resource =
              selector instanceof Database
                ? (selector as Database)
                : new Database({
                    type: selector.type,
                    id: selector.id,
                    parent: selector.parent as Selector<'namespace' | 'database'>,
                    storage: this,
                  });

            // Assign the `Storage` instance to the Resource.
            resource.storage = this;

            // Cache the Resource with its open Connection and Metadata.
            this.cache.set(selector.key, {
              resource,
              metadata,
              connection: await this.driver!.open(resolve(dir, 'db.sqlite'), { trace }),
            });

            this.logger?.info('created resource', {
              module: DiskStorage.name,
              trace: trace,
              dur: formatDuration(operation.duration),
            });

            if (emit)
              this.events?.emit(
                StorageCreateEvent.type,
                new StorageCreateEvent({ trace, resource }),
              );

            return {
              resource: resource as InstanceFor<S>,
              metadata: metadata as MetadataFor<S>,
            };
          }

          case contents instanceof Uint8Array: {
            const metadata = {
              key: selector.key,
              type: selector.type,
              parent: selector.parent?.key ?? null,
              size: contents.length,
              indexedAt: new Date(),
              createdAt: new Date(),
              modifiedAt: null,
            } satisfies DatabaseMetadata;

            await Promise.all([
              await writeFile(resolve(dir, 'db.sqlite'), contents),

              await writeFile(resolve(dir, 'metadata.json'), JSON.stringify(metadata)),
            ]);

            const resource =
              selector instanceof Database
                ? (selector as Database)
                : new Database({
                    type: selector.type,
                    id: selector.id,
                    parent: selector.parent as Selector<'namespace' | 'database'>,
                    storage: this,
                  });

            // Assign the `Storage` instance to the Resource.
            resource.storage = this;

            // Cache the Resource with its open Connection and Metadata.
            this.cache.set(selector.key, {
              resource,
              metadata,
              connection: await this.driver!.open(resolve(dir, 'db.sqlite'), { trace }),
            });

            this.logger?.info('created resource', {
              module: DiskStorage.name,
              trace: trace,
              dur: formatDuration(operation.duration),
            });

            if (emit)
              this.events?.emit(
                StorageCreateEvent.type,
                new StorageCreateEvent({ trace, resource }),
              );

            return {
              resource: resource as InstanceFor<S>,
              metadata: metadata as MetadataFor<S>,
            };
          }

          case contents instanceof Selector: {
            const source = await this.getContents(contents, { trace, emit: false });

            const metadata = {
              key: selector.key,
              type: selector.type,
              parent: selector.parent?.key ?? null,
              size: source.contents.length,
              indexedAt: new Date(),
              createdAt: new Date(),
              modifiedAt: null,
            } satisfies DatabaseMetadata;

            await Promise.all([
              await writeFile(resolve(dir, 'db.sqlite'), new Uint8Array()).then(() => {
                const writer = createWriteStream(resolve(dir, 'db.sqlite'));

                return pipeline(
                  Readable.fromWeb(
                    source.contents.stream as unknown as WebReadableStream,
                  ),
                  writer,
                );
              }),

              await writeFile(resolve(dir, 'metadata.json'), JSON.stringify(metadata)),
            ]);

            const resource =
              selector instanceof Database
                ? (selector as Database)
                : new Database({
                    type: selector.type,
                    id: selector.id,
                    parent: selector.parent as Selector<'namespace' | 'database'>,
                    storage: this,
                  });

            // Assign the `Storage` instance to the Resource.
            resource.storage = this;

            // Cache the Resource with its open Connection and Metadata.
            this.cache.set(selector.key, {
              resource,
              metadata,
              connection: await this.driver!.open(resolve(dir, 'db.sqlite'), { trace }),
            });

            this.logger?.info('created resource', {
              module: DiskStorage.name,
              trace: trace,
              dur: formatDuration(operation.duration),
            });

            if (emit)
              this.events?.emit(
                StorageCreateEvent.type,
                new StorageCreateEvent({ trace, resource }),
              );

            return {
              resource: resource as InstanceFor<S>,
              metadata: metadata as MetadataFor<S>,
            };
          }

          default:
            throw new Error(
              'Contents must be provided either as `ByteStream`, `Uint8Array`, or `Selector`',
            );
        }
      }

      case 'namespace': {
        const metadata = {
          key: selector.key,
          type: selector.type,
          parent: selector.parent?.key ?? null,
          indexedAt: new Date(),
          createdAt: new Date(),
          modifiedAt: null,
        } satisfies NamespaceMetadata;

        await writeFile(resolve(dir, 'metadata.json'), JSON.stringify(metadata));

        const resource =
          selector instanceof Namespace
            ? (selector as Namespace)
            : new Namespace({
                id: selector.id,
                parent: selector.parent as Selector<'namespace'>,
                storage: this,
              });

        // Assign the `Storage` instance to the Resource.
        resource.storage = this;

        // Cache the Resource with its Metadata and no Connection.
        this.cache.set(selector.key, {
          resource,
          metadata,
          connection: null,
        });

        this.logger?.info('created resource', {
          module: DiskStorage.name,
          trace: trace,
          dur: formatDuration(operation.duration),
        });

        if (emit)
          this.events?.emit(
            StorageCreateEvent.type,
            new StorageCreateEvent({ trace, resource }),
          );

        return {
          resource: resource as InstanceFor<S>,
          metadata: metadata as MetadataFor<S>,
        };
      }
    }
  }

  public async list(opts?: {
    parent?: Selector<'namespace'> | Selector<'database'> | null | undefined;
    trace?: Trace | null | undefined;
    emit?: boolean | null | undefined;
  }): Promise<Array<DatabaseMetadata | NamespaceMetadata>> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: StorageListEvent.type,
      trace,
    });

    const parent = opts?.parent;

    // Check if the parent Resource exists.
    if (parent && !(await this.has(parent, { trace, emit: false })))
      throw new ResourceNotFoundError(parent);

    const results: Array<DatabaseMetadata | NamespaceMetadata> = [];

    // Scan a directory and return all of its sub-directories.
    const scan = async (dir: string) =>
      readdir(dir, { withFileTypes: true }).then((contents) =>
        contents.filter((c) => c.isDirectory()).map((dir) => dir.name),
      );

    const dir = parent ? resolve(this.dir, parent.path) : this.dir;

    // Check if either the root or parent directory exists.
    if (!(await exists(dir))) {
      if (parent) throw new ResourceNotFoundError(parent);

      throw new Error(`Root directory \`${dir}\` does not exist`);
    }

    // For Namespaces, list all nested Namespaces and Databases.
    // For Databases, list all nested Snapshots and Branches.
    for (const { segment, type } of !parent || parent.type === 'namespace'
      ? [
          { segment: 'namespaces', type: 'namespace' as const },
          { segment: 'databases', type: 'database' as const },
        ]
      : [
          { segment: 'snapshots', type: 'snapshot' as const },
          { segment: 'branches', type: 'branch' as const },
        ]) {
      // Scan each directory (e.g. `namespaces/`, `databases/`, `snapshots/`, `branches/`)
      // and return all of its sub-directories.
      const dir = parent ? `${parent.path}/${segment}/` : `${segment}/`;

      // Check if the directory exists.
      if (!(await exists(resolve(this.dir, dir)))) continue;

      const resources = await scan(resolve(this.dir, dir));

      for (const id of resources) {
        const selector = new Selector({
          type,
          id,
          parent,
        });

        // For each sub-directory, check whether it contains all required files.
        if (await this.has(selector, { trace, emit: false })) {
          // Prefer cached metadata if available.
          const cached = this.cache.get(selector.key);
          if (cached) results.push(cached.metadata);
          else results.push(await this.getMetadata(selector, { trace, emit: false }));
        }
      }
    }

    this.logger?.info('listed resources', {
      module: DiskStorage.name,
      trace: trace,
      dur: formatDuration(operation.duration),
      parent: parent?.key ?? null,
      results: results.length.toString(),
    });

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

    // For Namespaces, check if their metadata file exists, for Databases,
    // check if they have an open `Connection` or if their binary file exists.
    const res =
      selector.type === 'namespace'
        ? this.cache.has(selector.key) ||
          (await exists(resolve(this.dir, selector.path, 'metadata.json')))
        : this.cache.has(selector.key) ||
          (await exists(resolve(this.dir, selector.path, 'db.sqlite')));

    this.logger?.info('checked resource', {
      module: DiskStorage.name,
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
  ): Promise<{
    resource: InstanceFor<S>;
    metadata: MetadataFor<S>;
  }> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: StorageGetEvent.type,
      trace,
    });

    // Check if the Resource exists.
    if (!(await this.has(selector, { trace, emit: false })))
      throw new ResourceNotFoundError(selector);

    // If cached, return from cache. Ensure storage is set.
    const cached = this.cache.get(selector.key);

    if (cached) {
      this.logger?.info('retrieved resource', {
        module: DiskStorage.name,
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
        resource: cached.resource as InstanceFor<S>,
        metadata: cached.metadata as MetadataFor<S>,
      };
    }

    const resource =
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
    resource.storage = this;

    this.logger?.info('retrieved resource', {
      module: DiskStorage.name,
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

    const metadata = await this.getMetadata(selector, { trace, emit: false });

    // Cache the Resource lazily with an open connection for DBs.
    if (selector.type === 'namespace')
      this.cache.set(selector.key, { resource, metadata, connection: null });
    else
      this.cache.set(selector.key, {
        resource,
        metadata,
        connection: await this.driver!.open(
          resolve(this.dir, selector.path, 'db.sqlite'),
          { trace },
        ),
      });

    return { resource: resource as InstanceFor<S>, metadata: metadata as MetadataFor<S> };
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

    // Check if the Resource exists.
    if (!(await this.has(selector, { trace, emit: false })))
      throw new ResourceNotFoundError(selector);

    const cached = this.cache.get(selector.key);

    const metadata = cached
      ? cached.metadata
      : await readFile(resolve(this.dir, selector.path, 'metadata.json'), 'utf-8')
          .then((metadata) => JSON.parse(metadata))
          .then((metadata) => ({
            ...metadata,
            indexedAt: new Date(metadata.indexedAt),
            createdAt: metadata.createdAt ? new Date(metadata.createdAt) : null,
            modifiedAt: metadata.modifiedAt ? new Date(metadata.modifiedAt) : null,
          }));

    this.logger?.info('retrieved resource metadata', {
      module: DiskStorage.name,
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

    return metadata as MetadataFor<S>;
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

    // Check if the Resource exists.
    if (!(await this.has(selector, { trace, emit: false })))
      throw new ResourceNotFoundError(selector);

    const contents =
      (await this.cache.get(selector.key)?.connection?.getContents()) ??
      ((await readFile(resolve(this.dir, selector.path, 'db.sqlite')).then((contents) =>
        binaryToByteStream(new Uint8Array(contents)),
      )) as ByteStream);

    const metadata = await this.getMetadata(selector, { trace, emit: false });

    this.logger?.info('retrieved resource contents', {
      module: DiskStorage.name,
      resource: selector.key,
      trace: trace,
      dur: formatDuration(operation.duration),
      size: contents.length.toString(),
    });

    if (emit)
      this.events?.emit(
        ResourceGetContentsEvent.type,
        new ResourceGetContentsEvent({
          trace,
          resource: selector,
        }),
      );

    return { contents, metadata };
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

    // Check if the Resource exists.
    if (!(await this.has(selector, { trace, emit: false })))
      throw new ResourceNotFoundError(selector);

    // Write the contents to a temporary file on disk.
    const tmp = crypto.randomUUID();
    const tmpFile = resolve(this.dir, selector.path, `${tmp}.tmp`);

    // Await pending operations for the Resource.
    await Promise.all(this.pending.get(selector.key) ?? []);

    const cached = this.cache.get(selector.key);

    // If a `Connection` is open for the Resource, close it temporarily.
    if (cached?.connection) {
      await cached.connection.close();
      cached.connection = null;
    }

    const dir = resolve(this.dir, selector.path);
    const path = resolve(dir, 'db.sqlite');

    // Update the contents of the Resource.
    switch (true) {
      case contents instanceof ByteStream: {
        await writeFile(tmpFile, new Uint8Array());

        const writer = createWriteStream(tmpFile);

        const stream = trackProgress(contents, {
          progress: ({ processed, total, percent, duration, eta }) => {
            this.logger?.debug(
              `writing to disk (${formatBytes(processed)}/${formatBytes(total)}, ${percent.toFixed(2)}%${eta ? `, ${formatDuration(eta)} remaining` : ''})`,
              {
                module: DiskStorage.name,
                resource: selector.key,
                trace: trace,
                dur: formatDuration(duration),
                processed: processed.toString(),
                total: total.toString(),
                percent: percent.toFixed(2),
              },
            );
          },
        });

        await pipeline(
          Readable.fromWeb(stream.stream as unknown as WebReadableStream),
          writer,
        );

        break;
      }

      case contents instanceof Uint8Array: {
        await writeFile(tmpFile, contents);

        break;
      }

      case contents instanceof Selector: {
        const sourcePath = resolve(this.dir, contents.path, 'db.sqlite');

        if (!(await exists(sourcePath))) throw new ResourceNotFoundError(contents);

        await copyFile(sourcePath, tmpFile);

        break;
      }

      default:
        throw new Error(
          'Contents must be provided either as `ByteStream`, `Uint8Array`, or `Selector`',
        );
    }

    // TODO (@juriadams): Open a temporary connection to the new contents to validate them.

    // Clean up previous state.
    await Promise.all([
      rm(path),
      rm(`${path}-wal`).catch(() => {}),
      rm(`${path}-shm`).catch(() => {}),
    ]);

    // Replace the original file with the temporary file.
    await rename(tmpFile, path);

    // Update the metadata and reopen the connection if the Resource is cached.
    if (cached) {
      const size = await stat(resolve(dir, 'db.sqlite')).then(({ size }) => size);

      (cached.metadata as DatabaseMetadata).size = size;
      (cached.metadata as DatabaseMetadata).modifiedAt = new Date();

      // Open a new Connection.
      cached.connection = await this.driver!.open(resolve(dir, 'db.sqlite'), { trace });

      // Update the metadata stored on disk.
      await writeFile(resolve(dir, 'metadata.json'), JSON.stringify(cached.metadata));
    }

    this.logger?.info('updated resource contents', {
      module: DiskStorage.name,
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

    // Check if the Resource exists.
    if (!(await this.has(selector, { trace, emit: false })))
      throw new ResourceNotFoundError(selector);

    let cached = this.cache.get(selector.key);

    // Ensure we have a cached reference and an open connection.
    if (!cached) {
      await this.get(selector, { trace, emit: false });

      cached = this.cache.get(selector.key)!;
    }

    const connection = cached.connection as Connection;

    const res = await connection.query<T>(transaction, {
      trace,
    });

    // If the Transaction modified the Resource, update its `modifiedAt` timestamp.
    if (transaction.statements.some(isWrite)) {
      cached.metadata.modifiedAt = new Date();

      await writeFile(
        resolve(this.dir, selector.path, 'metadata.json'),
        JSON.stringify(cached.metadata),
      );
    }

    this.logger?.info('applied transaction', {
      module: DiskStorage.name,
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

    return res;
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

    // Await pending operations for the Resource.
    await Promise.all(this.pending.get(selector.key) ?? []);

    const cached = this.cache.get(selector.key);

    // If a `Connection` is open for the Resource, close it.
    if (cached?.connection) await cached.connection.close();

    // Remove from cache.
    this.cache.delete(selector.key);

    this.logger?.info('freed resource', {
      module: DiskStorage.name,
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

    if (!(await this.has(selector, { trace, emit: false })))
      throw new ResourceNotFoundError(selector);

    // Await pending operations for the Resource.
    await Promise.all(this.pending.get(selector.key) ?? []);

    // Free the Resource.
    await this.free(selector, { trace, emit: false });

    const dir = resolve(this.dir, selector.path);

    // Delete all Files associated with the Resource.
    if (selector.type === 'namespace') {
      await rm(resolve(dir, 'metadata.json'));
    } else {
      await Promise.all([
        rm(resolve(dir, 'metadata.json')),
        rm(resolve(dir, 'db.sqlite')),
        rm(resolve(dir, 'db.sqlite-wal')).catch(() => {}),
        rm(resolve(dir, 'db.sqlite-shm')).catch(() => {}),
      ]);
    }

    this.logger?.info('deleted resource', {
      module: DiskStorage.name,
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
