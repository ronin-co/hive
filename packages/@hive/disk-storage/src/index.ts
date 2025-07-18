import { createWriteStream } from 'node:fs';
import {
  copyFile,
  exists,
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
import { formatBytes, formatDuration } from '@hive/sdk/format';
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
import { ByteStream, binaryToByteStream, trackProgress } from '@hive/streams';

export type DiskStorageConfig = {
  /**
   * Path to the directory in which to persist and look up binary contents
   * of requested Resources.
   *
   * Either an absolute path or a path relative to the current
   * working directory.
   */
  dir: string;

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

export class DiskStorage extends Storage {
  public static readonly name = 'disk-storage';

  /**
   * Absolute path to the directory in which to persist and look up binary
   * contents of requested Resources.
   */
  public readonly dir: string;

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
   * Map containing all pending operations per Resource.
   */
  private readonly pending: Map<string, Array<Promise<unknown>>>;

  /**
   * Map keeping track of all currently open `Connection` instances per Resource.
   */
  private readonly connections: Map<string, Connection>;

  constructor(config: DiskStorageConfig) {
    super();

    this.dir = resolve(config.dir);
    this.driver = config.driver;
    this.events = config.events ?? null;
    this.logger = config.logger ?? null;

    this.pending = new Map<string, Array<Promise<unknown>>>();
    this.connections = new Map<string, Connection>();
  }

  public async start(opts?: {
    trace?: Trace | null | undefined;
    emit?: boolean | null | undefined;
  }): Promise<this> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: StorageStartEvent.type,
      trace,
    });

    // Check if the configured directory exists and is accessible.
    await exists(this.dir)
      .then((exists) => {
        const operation = new Operation({
          trace,
        });

        if (!exists)
          return mkdir(this.dir, { recursive: true }).then(() => {
            this.logger?.info(
              `[${DiskStorage.name}] [${formatDuration(operation.duration)}] prepared directory \`${this.dir}\``,
              {
                labels: {
                  component_name: DiskStorage.name,
                },
                metadata: {
                  trace_id: trace,
                },
              },
            );
          });
      })
      .catch((err) => {
        const error =
          err instanceof Error
            ? new Error(
                `Unable to access or prepare configured directory \`${this.dir}\`: ${err.message}`,
              )
            : new Error(
                `Unable to access or prepare configured directory \`${this.dir}\`: ${String(err)}`,
              );

        throw error;
      });

    this.logger?.info(
      `[${DiskStorage.name}] [${formatDuration(operation.duration)}] started \`DiskStorage\` instance`,
      {
        labels: {
          component_name: DiskStorage.name,
        },
        metadata: {
          trace_id: trace,
        },
      },
    );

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

    // Free all currently open `Connection` instances.
    for (const key of this.connections.keys())
      await this.free(new Selector(key), { trace, emit: false });

    this.logger?.info(
      `[${DiskStorage.name}] [${formatDuration(operation.duration)}] stopped \`DiskStorage\` instance`,
      {
        labels: {
          component_name: DiskStorage.name,
        },
        metadata: {
          trace_id: trace,
        },
      },
    );

    if (emit) this.events?.emit(StorageStopEvent.type, new StorageStopEvent({ trace }));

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

    if (selector.type === 'namespace') {
      await writeFile(
        resolve(dir, 'metadata.json'),
        JSON.stringify(opts?.metadata ?? {}),
      );
    } else {
      const file = resolve(dir, 'db.sqlite');

      const contents =
        (
          opts as {
            contents?:
              | ByteStream
              | Uint8Array
              | Selector<'database' | 'snapshot' | 'branch'>
              | null
              | undefined;
          }
        )?.contents ?? SQLITE_FIXTURE;

      const metadata =
        opts?.metadata ??
        (contents instanceof Selector ? await this.getMetadata(contents, { trace }) : {});

      switch (true) {
        case contents instanceof ByteStream: {
          // Stream the contents into their file.
          await writeFile(file, new Uint8Array());

          const writer = createWriteStream(file);

          const stream = trackProgress(contents, {
            progress: ({ processed, total, percent, duration, eta }) => {
              this.logger?.info(
                `[${DiskStorage.name}] [${formatDuration(duration)}] wrote ${formatBytes(processed)}/${formatBytes(total)} to disk (${percent.toFixed(2)}%${eta ? `, ${formatDuration(eta)} remaining` : ''})`,
                {
                  labels: {
                    component_name: DiskStorage.name,
                    resource_key: selector.key,
                  },
                  metadata: {
                    trace_id: trace,
                  },
                },
              );
            },
          });

          await pipeline(
            Readable.fromWeb(stream.stream as unknown as WebReadableStream),
            writer,
          );

          // Write the metadata to the file.
          await writeFile(resolve(dir, 'metadata.json'), JSON.stringify(metadata));

          break;
        }

        case contents instanceof Uint8Array: {
          // Write the contents to the file.
          await writeFile(file, contents);

          // Write the metadata to the file.
          await writeFile(resolve(dir, 'metadata.json'), JSON.stringify(metadata));

          break;
        }

        case contents instanceof Selector: {
          // Copy the contents from the source file.
          const sourcePath = resolve(this.dir, contents.path, 'db.sqlite');

          if (!(await exists(sourcePath))) throw new ResourceNotFoundError(contents);

          await copyFile(sourcePath, file);

          // Write the metadata to the file.
          await writeFile(resolve(dir, 'metadata.json'), JSON.stringify(metadata));

          break;
        }

        default:
          throw new Error(
            'Contents must be provided either as `ByteStream`, `Uint8Array`, or `Selector`',
          );
      }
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
      `[${DiskStorage.name}] [${formatDuration(operation.duration)}] created ${selector.name}`,
      {
        labels: {
          component_name: DiskStorage.name,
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
    parent?: Selector<'namespace'> | Selector<'database'> | null | undefined;
    trace?: Trace | null | undefined;
    emit?: boolean | null | undefined;
  }): Promise<Array<Selector>> {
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

    const results: Array<Selector> = [];

    // Scan a directory and return all of its sub-directories.
    const scan = async (dir: string) =>
      readdir(dir, { withFileTypes: true }).then((contents) =>
        contents.filter((c) => c.isDirectory()).map((dir) => dir.name),
      );

    // Check if either the root or parent directory exists.
    const dir = parent ? resolve(this.dir, parent.path) : this.dir;
    if (!(await exists(dir))) return results;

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
        if (await this.has(selector, { trace, emit: false })) results.push(selector);
      }
    }

    this.logger?.info(
      `[${DiskStorage.name}] [${formatDuration(operation.duration)}] listed ${results.length} resources`,
      {
        labels: {
          component_name: DiskStorage.name,
        },
        metadata: {
          trace_id: trace,
        },
      },
    );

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
        ? await exists(resolve(this.dir, selector.path, 'metadata.json'))
        : this.connections.has(selector.key) ||
          (await exists(resolve(this.dir, selector.path, 'db.sqlite')));

    this.logger?.info(
      `[${DiskStorage.name}] [${formatDuration(operation.duration)}] checked if ${selector.name} exists`,
      {
        labels: {
          component_name: DiskStorage.name,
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

    // Check if the Resource exists.
    if (!(await this.has(selector, { trace, emit: false })))
      throw new ResourceNotFoundError(selector);

    // If the Resource is a Database and no `Connection` is open for it,
    // open one and keep its reference.
    if (selector.type !== 'namespace' && !this.connections.has(selector.key)) {
      this.connections.set(
        selector.key,
        await this.driver.open(resolve(this.dir, selector.path, 'db.sqlite'), { trace }),
      );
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
      `[${DiskStorage.name}] [${formatDuration(operation.duration)}] retrieved ${selector.name}`,
      {
        labels: {
          component_name: DiskStorage.name,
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
    if (!(await this.has(selector, { trace, emit: false })))
      throw new ResourceNotFoundError(selector);

    const file = resolve(this.dir, selector.path, 'metadata.json');

    // Falls back to `{}` if the file does not exist.
    const raw = JSON.parse(await readFile(file, 'utf-8').catch(() => '{}'));

    const metadata =
      selector.type === 'namespace'
        ? raw
        : {
            ...raw,
            size: await this.getSize(
              selector as Selector<'database' | 'snapshot' | 'branch'>,
              {
                trace,
                emit: false,
              },
            ),
          };

    this.logger?.info(
      `[${DiskStorage.name}] [${formatDuration(operation.duration)}] retrieved metadata of ${selector.name}`,
      {
        labels: {
          component_name: DiskStorage.name,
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
    if (!(await this.has(selector, { trace, emit: false })))
      throw new ResourceNotFoundError(selector);

    const file = resolve(this.dir, selector.path, 'metadata.json');

    const updated =
      selector.type === 'namespace'
        ? metadata
        : {
            ...metadata,
            size: undefined,
          };

    await writeFile(file, JSON.stringify(updated));

    const res =
      selector.type === 'namespace'
        ? updated
        : {
            ...updated,
            // Dynamically attach the size of the Resource.
            size: await this.getSize(
              selector as Selector<'database' | 'snapshot' | 'branch'>,
              {
                trace,
                emit: false,
              },
            ),
          };

    this.logger?.info(
      `[${DiskStorage.name}] [${formatDuration(operation.duration)}] updated metadata of ${selector.name}`,
      {
        labels: {
          component_name: DiskStorage.name,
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

    // Check if the Resource exists.
    if (!(await this.has(selector, { trace, emit: false })))
      throw new ResourceNotFoundError(selector);

    const { size } = await stat(resolve(this.dir, selector.path, 'db.sqlite'));

    this.logger?.info(
      `[${DiskStorage.name}] [${formatDuration(operation.duration)}] retrieved size of ${selector.name}`,
      {
        labels: {
          component_name: DiskStorage.name,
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

    return size;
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

    // Check if the Resource exists.
    if (!(await this.has(selector, { trace, emit: false })))
      throw new ResourceNotFoundError(selector);

    const contents =
      (await this.connections.get(selector.key)?.getContents()) ??
      ((await readFile(resolve(this.dir, selector.path, 'db.sqlite')).then((contents) =>
        binaryToByteStream(new Uint8Array(contents)),
      )) as ByteStream);

    this.logger?.info(
      `[${DiskStorage.name}] [${formatDuration(operation.duration)}] retrieved contents of ${selector.name}`,
      {
        labels: {
          component_name: DiskStorage.name,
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

    return contents;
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

    // Write the provided contents to the temporary file.
    switch (true) {
      case contents instanceof ByteStream: {
        await writeFile(tmpFile, new Uint8Array());

        const writer = createWriteStream(tmpFile);

        const stream = trackProgress(contents, {
          progress: ({ processed, total, percent, duration, eta }) => {
            this.logger?.info(
              `[${DiskStorage.name}] [${formatDuration(duration)}] wrote ${formatBytes(processed)}/${formatBytes(total)} to disk (${percent.toFixed(2)}%${eta ? `, ${formatDuration(eta)} remaining` : ''})`,
              {
                labels: {
                  component_name: DiskStorage.name,
                  resource_key: selector.key,
                },
                metadata: {
                  trace_id: trace,
                },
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

    // Await pending operations for the Resource.
    await Promise.all(this.pending.get(selector.key) ?? []);

    // If a `Connection` is open for the Resource, close it and free it.
    await this.free(selector, { trace, emit: false });

    // Replace the original file with the temporary file.
    await rename(tmpFile, resolve(this.dir, selector.path, 'db.sqlite'));

    this.logger?.info(
      `[${DiskStorage.name}] [${formatDuration(operation.duration)}] updated contents of ${selector.name}`,
      {
        labels: {
          component_name: DiskStorage.name,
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

    // Check if the Resource exists.
    if (!(await this.has(selector, { trace, emit: false })))
      throw new ResourceNotFoundError(selector);

    let connection = this.connections.get(selector.key);

    // If no `Connection` is open for the Resource, open one and keep
    // its reference.
    if (!connection) {
      connection = await this.driver.open(resolve(this.dir, selector.path, 'db.sqlite'), {
        trace,
      });

      this.connections.set(selector.key, connection);
    }

    const res = await connection.query<T>(query, {
      trace,
    });

    this.logger?.info(
      `[${DiskStorage.name}] [${formatDuration(operation.duration)}] queried ${selector.name}`,
      {
        labels: {
          component_name: DiskStorage.name,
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

    const connection = this.connections.get(selector.key);

    // If a `Connection` is open for the Resource, close it and free it.
    if (connection) {
      await connection.close();
      this.connections.delete(selector.key);
    }

    this.logger?.info(
      `[${DiskStorage.name}] [${formatDuration(operation.duration)}] freed ${selector.name}`,
      {
        labels: {
          component_name: DiskStorage.name,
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

    if (!(await this.has(selector, { trace, emit: false })))
      throw new ResourceNotFoundError(selector);

    // Await pending operations for the Resource.
    await Promise.all(this.pending.get(selector.key) ?? []);

    // Free the Resource.
    await this.free(selector, { trace, emit: false });

    const files =
      selector.type === 'namespace' ? ['metadata.json'] : ['metadata.json', 'db.sqlite'];

    // Delete all Files associated with the Resource.
    await Promise.all(files.map((file) => rm(resolve(this.dir, selector.path, file))));

    this.logger?.info(
      `[${DiskStorage.name}] [${formatDuration(operation.duration)}] deleted ${selector.name}`,
      {
        labels: {
          component_name: DiskStorage.name,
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
