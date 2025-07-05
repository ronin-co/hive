import { createWriteStream } from 'node:fs';
import {
  copyFile,
  exists,
  mkdir,
  readdir,
  readFile,
  rename,
  stat,
  unlink,
  writeFile,
} from 'node:fs/promises';
import { resolve } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { ReadableStream as WebReadableStream } from 'node:stream/web';
import {
  Database,
  type DatabaseMetadata,
  type Driver,
  type EventEmitter,
  type EventMap,
  type InstanceFor,
  type Logger,
  Namespace,
  type NamespaceMetadata,
  Operation,
  type Query,
  RESOURCE_TYPES,
  ResourceExistsError,
  ResourceGetContentsEvent,
  ResourceGetMetadataEvent,
  ResourceGetSizeEvent,
  ResourceNotFoundError,
  ResourceQueryEvent,
  ResourceSetContentsEvent,
  ResourceSetMetadataEvent,
  type Row,
  Selector,
  SQLITE_FIXTURE,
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
import { formatBytes, formatDuration } from '@sqlite-engine/sdk/format';
import { ByteStream, trackProgress } from '@sqlite-engine/streams';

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

  constructor(config: DiskStorageConfig) {
    super();

    this.dir = resolve(config.dir);
    this.driver = config.driver;
    this.events = config.events ?? null;
    this.logger = config.logger ?? null;

    this.pending = new Map<string, Array<Promise<unknown>>>();
  }

  public async start(opts?: { trace?: Trace | null | undefined }): Promise<this> {
    const trace = opts?.trace ?? crypto.randomUUID();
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

    this.events?.emit(StorageStartEvent.type, new StorageStartEvent({ trace }));

    return this;
  }

  public async stop(opts?: { trace?: Trace | null | undefined }): Promise<this> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: StorageStopEvent.type,
      trace,
    });

    await Promise.all(this.pending.values());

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

    this.events?.emit(StorageStopEvent.type, new StorageStopEvent({ trace }));

    return this;
  }

  public async create<const S extends Selector>(
    selector: S,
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
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: StorageCreateEvent.type,
      trace,
    });

    // If the Resource has a parent, check if the parent exists.
    if (selector.parent && !(await exists(resolve(this.dir, selector.parent.path))))
      throw new ResourceNotFoundError(selector.parent);

    const dir = resolve(this.dir, selector.path);

    // Create the directory for the Resource.
    await mkdir(dir, { recursive: true });

    if (selector.type === 'namespace') {
      // Check if the Resource already exists.
      if (await exists(resolve(dir, 'metadata.json')))
        throw new ResourceExistsError(selector);

      const metadata = opts?.metadata ?? {};

      await writeFile(resolve(dir, 'metadata.json'), JSON.stringify(metadata));
    } else {
      const file = resolve(dir, 'db.sqlite');

      if (await exists(file))
        // Check if the Resource already exists.
        throw new ResourceExistsError(selector);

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

      // Open a `Connection` instance for the Resource to check if the provided
      // contents are valid.
      const connection = await this.driver.open(file, { trace }).catch((err) => {
        // Remove the file if it cannot be opened.
        unlink(file);

        throw err;
      });

      await connection.close();
    }

    const res =
      selector instanceof Namespace
        ? selector
        : selector.type === 'namespace'
          ? new Namespace({
              id: selector.id,
              parent: selector.parent,
              storage: this,
            })
          : selector instanceof Database
            ? selector
            : new Database({
                type: selector.type,
                id: selector.id,
                parent: selector.parent,
                storage: this,
              });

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
  }): Promise<Array<Selector>> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: StorageListEvent.type,
      trace,
    });

    const parent = opts?.parent;

    // Check if the parent Resource exists.
    if (parent && !(await exists(resolve(this.dir, parent.path))))
      throw new ResourceNotFoundError(parent);

    const results: Array<Selector> = [];

    // Utility to scan a directory and return all listed
    const scan = async (dir: string) =>
      readdir(dir, { withFileTypes: true }).then((contents) =>
        contents.filter((c) => c.isDirectory()).map((dir) => dir.name),
      );

    const path = parent ? resolve(this.dir, parent.path) : this.dir;
    if (!(await exists(path))) return results;

    for (const { path: segment, name: type } of RESOURCE_TYPES) {
      const prefix = parent ? `${parent.path}/${segment}/` : `${segment}/`;

      // If the directory does not exist, return immediately.
      if (!(await exists(resolve(this.dir, prefix)))) continue;

      const resources = await scan(resolve(this.dir, prefix));

      for (const resource of resources) {
        // For Namespaces, check if their metadata file exists, for Databases,
        // check if their database file exists.
        const file = segment === 'namespaces' ? 'metadata.json' : 'db.sqlite';

        if (!(await exists(resolve(this.dir, prefix, resource, file)))) continue;

        results.push(new Selector({ type, id: resource, parent: opts?.parent }));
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
    opts?: { trace?: Trace | null | undefined },
  ): Promise<boolean> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: StorageHasEvent.type,
      trace,
    });

    const res = await exists(
      resolve(
        this.dir,
        selector.path,
        selector.type === 'namespace' ? 'metadata.json' : 'db.sqlite',
      ),
    );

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
    opts?: { trace?: Trace | null | undefined },
  ): Promise<InstanceFor<S>> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: StorageGetEvent.type,
      trace,
    });

    const file = resolve(
      this.dir,
      selector.path,
      selector.type === 'namespace' ? 'metadata.json' : 'db.sqlite',
    );

    // Check if the Resource exists.
    if (!(await exists(file))) throw new ResourceNotFoundError(selector);

    const res =
      selector instanceof Namespace
        ? selector
        : selector.type === 'namespace'
          ? new Namespace({
              id: selector.id,
              parent: selector.parent,
              storage: this,
            })
          : selector instanceof Database
            ? selector
            : new Database({
                type: selector.type,
                id: selector.id,
                parent: selector.parent,
                storage: this,
              });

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
    opts?: { trace?: Trace | null | undefined },
  ): Promise<S['type'] extends 'namespace' ? NamespaceMetadata : DatabaseMetadata> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: ResourceGetMetadataEvent.type,
      trace,
    });

    // Check if the Resource exists.
    if (!(await this.has(selector, { trace }))) throw new ResourceNotFoundError(selector);

    const file = resolve(this.dir, selector.path, 'metadata.json');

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

    this.events?.emit(
      ResourceGetMetadataEvent.type,
      new ResourceGetMetadataEvent({
        trace,
        resource: selector,
      }),
    );

    return metadata as S['type'] extends 'namespace'
      ? NamespaceMetadata
      : DatabaseMetadata;
  }

  public async setMetadata<const S extends Selector>(
    selector: S,
    metadata: Partial<
      S['type'] extends 'namespace' ? NamespaceMetadata : Omit<DatabaseMetadata, 'size'>
    >,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<S['type'] extends 'namespace' ? NamespaceMetadata : DatabaseMetadata> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const _operation = new Operation({
      type: ResourceSetMetadataEvent.type,
      trace,
    });

    // Check if the Resource exists.
    if (!(await this.has(selector, { trace }))) throw new ResourceNotFoundError(selector);

    const file = resolve(this.dir, selector.path, 'metadata.json');

    const updated =
      selector.type === 'namespace'
        ? (metadata as NamespaceMetadata)
        : ({ ...metadata, size: undefined } as Omit<DatabaseMetadata, 'size'>);

    await writeFile(file, JSON.stringify(updated));

    const res =
      selector.type === 'namespace'
        ? (updated satisfies NamespaceMetadata)
        : ({
            ...updated,
            size: await this.getSize(
              selector as Selector<'database' | 'snapshot' | 'branch'>,
              {
                trace,
              },
            ),
          } satisfies DatabaseMetadata);

    this.logger?.info(
      `[${DiskStorage.name}] [${formatDuration(_operation.duration)}] updated metadata of ${selector.name}`,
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

    this.events?.emit(
      ResourceSetMetadataEvent.type,
      new ResourceSetMetadataEvent({
        trace,
        resource: selector,
        metadata: res,
      }),
    );

    return res as S['type'] extends 'namespace' ? NamespaceMetadata : DatabaseMetadata;
  }

  public async getSize(
    selector: Selector<'database' | 'snapshot' | 'branch'>,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<number> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: ResourceGetSizeEvent.type,
      trace,
    });

    const file = resolve(this.dir, selector.path, 'db.sqlite');
    if (!(await exists(file))) throw new ResourceNotFoundError(selector);

    const { size } = await stat(file);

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
    opts?: { trace?: Trace | null | undefined },
  ): Promise<ByteStream> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: ResourceGetContentsEvent.type,
      trace,
    });

    const file = resolve(this.dir, selector.path, 'db.sqlite');
    if (!(await exists(file))) throw new ResourceNotFoundError(selector);

    const connection = await this.driver.open(file, { trace });
    const contents = await connection.getContents();

    await connection.close();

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
    opts?: { trace?: Trace | null | undefined },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: ResourceSetContentsEvent.type,
      trace,
    });

    const file = resolve(this.dir, selector.path, 'db.sqlite');

    // Check if the Resource exists.
    if (!(await this.has(selector, { trace }))) throw new ResourceNotFoundError(selector);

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

    // Open a `Connection` instance for the Resource to check if the provided
    // contents are valid.
    const connection = await this.driver.open(tmpFile, { trace }).catch((err) => {
      // Remove the file if it cannot be opened.
      unlink(tmpFile);

      throw err;
    });

    await connection.close();

    // Await pending operations for the Resource.
    await Promise.all(this.pending.get(selector.key) ?? []);

    // Rename the temporary file to the final file.
    await rename(tmpFile, file);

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

    this.events?.emit(
      ResourceSetContentsEvent.type,
      new ResourceSetContentsEvent({
        trace,
        resource: selector,
      }),
    );
  }

  public async query<T extends Array<Row>>(
    selector: Selector<'database' | 'snapshot' | 'branch'>,
    query: Query,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<StatementResult<T>> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: ResourceQueryEvent.type,
      trace,
    });

    const file = resolve(this.dir, selector.path, 'db.sqlite');
    if (!(await exists(file))) throw new ResourceNotFoundError(selector);

    const connection = await this.driver.open(file, { trace });

    const result = await connection.query(query, {
      trace,
    });

    await connection.close();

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

  public async free(
    selector: Selector,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: StorageFreeEvent.type,
      trace,
    });

    // Await pending operations for the Resource.
    await Promise.all(this.pending.get(selector.key) ?? []);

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
    opts?: { trace?: Trace | null | undefined },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: StorageDeleteEvent.type,
      trace,
    });

    const file = resolve(
      this.dir,
      selector.path,
      selector.type === 'namespace' ? 'metadata.json' : 'db.sqlite',
    );

    // Check if the Resource exists.
    if (!(await exists(file))) throw new ResourceNotFoundError(selector);

    // Await pending operations for the Resource.
    await Promise.all(this.pending.get(selector.key) ?? []);

    // Remove the file from disk.
    await unlink(file);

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

    this.events?.emit(
      StorageDeleteEvent.type,
      new StorageDeleteEvent({
        trace,
        resource: selector,
      }),
    );
  }
}
