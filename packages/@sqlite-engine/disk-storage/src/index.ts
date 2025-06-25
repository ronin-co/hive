import { createReadStream, createWriteStream } from 'node:fs';
import {
  copyFile,
  exists,
  mkdir,
  readdir,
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
  type Connection,
  type Driver,
  type EventEmitter,
  type EventMap,
  type Logger,
  Operation,
  type Query,
  RESOURCE_TYPES,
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
import { formatBytes, formatDuration } from '@sqlite-engine/sdk/format';
import { ByteStream, byteStreamToBinary, trackProgress } from '@sqlite-engine/streams';
import { createHash } from 'node:crypto';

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
  private readonly dir: string;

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
   * Map containing all open `Connection` instances.
   */
  private readonly connections: Map<string, Connection>;

  /**
   * Map containing all pending operations.
   */
  private readonly pending: Map<string, Array<Promise<unknown>>>;

  constructor(config: DiskStorageConfig) {
    super();

    this.dir = resolve(config.dir);
    this.driver = config.driver;
    this.events = config.events ?? null;
    this.logger = config.logger ?? null;

    this.connections = new Map<string, Connection>();
    this.pending = new Map<string, Array<Promise<unknown>>>();
  }

  public async start(opts?: {
    trace?: Trace | null | undefined;
  }): Promise<this> {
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

  public async stop(opts?: {
    trace?: Trace | null | undefined;
  }): Promise<this> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: StorageStopEvent.type,
      trace,
    });

    await Promise.all(this.pending.values());

    // Free all currently open Resources.
    await Promise.all(
      this.connections.keys().map((key) => this.free(Selector.fromKey(key), { trace })),
    );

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

    // If the Resource has a parent, check if the parent exists.
    if (resource.parent && !(await exists(resolve(this.dir, resource.parent.path))))
      throw new ResourceNotFoundError(resource.parent);

    const dir = resolve(this.dir, resource.path);
    const file = resolve(dir, 'db.sqlite');

    // Check if the Resource already exists.
    if (await exists(file)) throw new ResourceExistsError(resource);

    // Create the directory for the Resource.
    await mkdir(dir, { recursive: true });

    switch (true) {
      case contents instanceof ByteStream: {
        await writeFile(file, new Uint8Array());

        const writer = createWriteStream(file);

        const stream = trackProgress(contents, {
          progress: ({ processed, total, percent, duration, eta }) => {
            this.logger?.info(
              `[${DiskStorage.name}] [${formatDuration(duration)}] wrote ${formatBytes(processed)}/${formatBytes(total)} to disk (${percent.toFixed(2)}%${eta ? `, ${formatDuration(eta)} remaining` : ''})`,
              {
                labels: {
                  component_name: DiskStorage.name,
                  resource_key: resource.key,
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
        await writeFile(file, contents);

        break;
      }

      case contents instanceof Selector: {
        const sourcePath = resolve(this.dir, contents.path, 'db.sqlite');

        if (!(await exists(sourcePath))) throw new ResourceNotFoundError(contents);

        await copyFile(sourcePath, file);

        break;
      }

      case contents instanceof Resource: {
        const sourcePath = resolve(this.dir, contents.selector.path, 'db.sqlite');

        if (!(await exists(sourcePath)))
          throw new ResourceNotFoundError(contents.selector);

        await copyFile(sourcePath, file);

        break;
      }

      default:
        throw new Error(
          'Contents must be provided either as `ByteStream`, `Uint8Array`, `Selector` or `Resource`',
        );
    }

    const connection = this.driver.fs
      ? await this.driver.open(file, { trace })
      : await this.driver.open(
          await this.getContents(resource, { trace }).then(byteStreamToBinary),
          { trace },
        );

    this.connections.set(resource.key, connection);

    const res = new Resource({
      selector: resource,
      storage: this,
    });

    this.logger?.info(
      `[${DiskStorage.name}] [${formatDuration(operation.duration)}] created ${resource.name}`,
      {
        labels: {
          component_name: DiskStorage.name,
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

  // biome-ignore lint/complexity/noExcessiveCognitiveComplexity: Negligible.
  public async list(opts?: {
    parent?: Selector | Resource | null | undefined;
    trace?: Trace | null | undefined;
  }): Promise<Array<Selector>> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: StorageListEvent.type,
      trace,
    });

    const parent =
      opts?.parent instanceof Resource ? opts?.parent.selector : opts?.parent;

    // Check if the parent exists.
    if (parent && !(await exists(resolve(this.dir, parent.path))))
      throw new ResourceNotFoundError(parent);

    const results = new Array<Selector>();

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
        if (!(await exists(resolve(this.dir, prefix, resource, 'db.sqlite')))) continue;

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
    selector: Selector | Resource,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<boolean> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: StorageHasEvent.type,
      trace,
    });

    const resource = selector instanceof Resource ? selector.selector : selector;

    const res = await exists(resolve(this.dir, resource.path, 'db.sqlite'));

    this.logger?.info(
      `[${DiskStorage.name}] [${formatDuration(operation.duration)}] checked if ${resource.name} exists`,
      {
        labels: {
          component_name: DiskStorage.name,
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

  public async get(
    selector: Selector | Resource,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<Resource> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: StorageGetEvent.type,
      trace,
    });

    const resource = selector instanceof Resource ? selector.selector : selector;

    const file = resolve(this.dir, resource.path, 'db.sqlite');

    // Check if the Resource exists.
    if (!(await exists(file))) throw new ResourceNotFoundError(resource);

    const res = new Resource({
      selector: resource,
      storage: this,
    });

    this.logger?.info(
      `[${DiskStorage.name}] [${formatDuration(operation.duration)}] retrieved ${resource.name}`,
      {
        labels: {
          component_name: DiskStorage.name,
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

    const file = resolve(this.dir, resource.path, 'db.sqlite');
    if (!(await exists(file))) throw new ResourceNotFoundError(resource);

    // If a `Connection` instance for the Resource is open, retrieve the size
    // from it directly. If not, get the size through the file system.
    const size = this.connections.has(resource.key)
      ? this.connections.get(resource.key)!.getSize()
      : (await stat(file)).size;

    this.logger?.info(
      `[${DiskStorage.name}] [${formatDuration(operation.duration)}] retrieved size of ${resource.name}`,
      {
        labels: {
          component_name: DiskStorage.name,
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

    return size;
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

    const file = resolve(this.dir, resource.path, 'db.sqlite');

    // Check if the Resource exists.
    if (!(await exists(file))) throw new ResourceNotFoundError(resource);

    // If a `Connection` instance for the Resource is open, retrieve the hash
    // from it directly. If not, get the hash through the file system.
    const hash = this.connections.has(resource.key)
      ? this.connections.get(resource.key)!.getHash()
      : await (async () => {
          const hash = createHash('md5');

          await pipeline(createReadStream(file), hash);

          return `md5:${hash.digest('hex')}`;
        })();

    this.logger?.info(
      `[${DiskStorage.name}] [${formatDuration(operation.duration)}] retrieved hash of ${resource.name}`,
      {
        labels: {
          component_name: DiskStorage.name,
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

    return hash;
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

    const file = resolve(this.dir, resource.path, 'db.sqlite');
    if (!(await exists(file))) throw new ResourceNotFoundError(resource);

    // If a `Connection` instance for the Resource is open, retrieve the contents
    // from it directly. If not, get the contents through the file system.
    const contents = this.connections.has(resource.key)
      ? this.connections.get(resource.key)!.getContents()
      : await (async () => {
          const size = await this.getSize(resource, { trace });

          return new ByteStream(
            Readable.toWeb(
              createReadStream(file),
            ) as unknown as ReadableStream<Uint8Array>,
            {
              length: size,
            },
          );
        })();

    this.logger?.info(
      `[${DiskStorage.name}] [${formatDuration(operation.duration)}] retrieved contents of ${resource.name}`,
      {
        labels: {
          component_name: DiskStorage.name,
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

    return contents;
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

    const file = resolve(this.dir, resource.path, 'db.sqlite');

    // Check if the Resource exists.
    if (!(await this.has(resource, { trace }))) throw new ResourceNotFoundError(resource);

    // Temporary file to write the provided contents to.
    const tmpFile = resolve(this.dir, resource.path, `${crypto.randomUUID()}.tmp`);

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
                  resource_key: resource.key,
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

      case contents instanceof Resource: {
        const sourcePath = resolve(this.dir, contents.selector.path, 'db.sqlite');

        if (!(await exists(sourcePath)))
          throw new ResourceNotFoundError(contents.selector);

        await copyFile(sourcePath, tmpFile);

        break;
      }

      default:
        throw new Error(
          'Contents must be provided either as `ByteStream`, `Uint8Array`, `Selector` or `Resource`',
        );
    }

    // Await pending operations for the Resource.
    await Promise.all(this.pending.get(resource.key) ?? []);

    // If a `Connection` instance for the Resource is open, close it.
    if (this.connections.has(resource.key))
      await this.connections.get(resource.key)!.close();

    // Rename the temporary file to the final file.
    await rename(tmpFile, file);

    // Open a new `Connection` for the Resource.
    const connection = this.driver.fs
      ? await this.driver.open(file, { trace })
      : await this.driver.open(
          await this.getContents(resource, { trace }).then(byteStreamToBinary),
          { trace },
        );

    this.connections.set(resource.key, connection);

    this.logger?.info(
      `[${DiskStorage.name}] [${formatDuration(operation.duration)}] updated contents of ${resource.name}`,
      {
        labels: {
          component_name: DiskStorage.name,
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

    const file = resolve(this.dir, resource.path, 'db.sqlite');
    if (!(await exists(file))) throw new ResourceNotFoundError(resource);

    // If a `Connection` instance for the Resource is open, use it to execute
    // the query. If not, open a new one.
    const connection = this.connections.has(resource.key)
      ? this.connections.get(resource.key)!
      : this.driver.fs
        ? await this.driver.open(file, { trace })
        : await this.driver.open(
            await this.getContents(resource, { trace }).then(byteStreamToBinary),
            { trace },
          );

    const result = await connection.query(query, {
      trace,
    });

    this.logger?.info(
      `[${DiskStorage.name}] [${formatDuration(operation.duration)}] queried ${resource.name}`,
      {
        labels: {
          component_name: DiskStorage.name,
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

  public async free(
    selector: Selector | Resource,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: StorageFreeEvent.type,
      trace,
    });

    const resource = selector instanceof Resource ? selector.selector : selector;

    // Await pending operations for the Resource.
    await Promise.all(this.pending.get(resource.key) ?? []);

    // Check if a `Connection` instance for the Resource is open.
    if (this.connections.has(resource.key)) {
      // If the configured `Driver` does not support interacting with the file
      // system, write the contents from the `Connection` instance to disk.
      if (!this.driver.fs) {
        const file = resolve(this.dir, resource.path, 'db.sqlite');

        const contents = await this.connections.get(resource.key)!.getContents();

        const writer = createWriteStream(file);

        const stream = trackProgress(contents, {
          progress: ({ processed, total, percent, duration, eta }) => {
            this.logger?.info(
              `[${DiskStorage.name}] [${formatDuration(duration)}] wrote ${formatBytes(processed)}/${formatBytes(total)} to disk (${percent.toFixed(2)}%${eta ? `, ${formatDuration(eta)} remaining` : ''})`,
              {
                labels: {
                  component_name: DiskStorage.name,
                  resource_key: resource.key,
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
      }

      // Close the `Connection` instance.
      await this.connections.get(resource.key)!.close();
    }

    this.logger?.info(
      `[${DiskStorage.name}] [${formatDuration(operation.duration)}] freed ${resource.name}`,
      {
        labels: {
          component_name: DiskStorage.name,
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
    opts?: { trace?: Trace | null | undefined },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: StorageDeleteEvent.type,
      trace,
    });

    const resource = selector instanceof Resource ? selector.selector : selector;

    // Check if the Resource exists.
    if (!(await exists(resolve(this.dir, resource.path, 'db.sqlite'))))
      throw new ResourceNotFoundError(resource);

    // Await pending operations for the Resource.
    await Promise.all(this.pending.get(resource.key) ?? []);

    const file = resolve(this.dir, resource.path, 'db.sqlite');

    // If a `Connection` instance for the Resource is open, close it.
    if (this.connections.has(resource.key))
      await this.connections.get(resource.key)!.close();

    // Remove the file from disk.
    await unlink(file);

    this.logger?.info(
      `[${DiskStorage.name}] [${formatDuration(operation.duration)}] deleted ${resource.name}`,
      {
        labels: {
          component_name: DiskStorage.name,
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
