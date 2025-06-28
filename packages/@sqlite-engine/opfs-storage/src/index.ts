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
import { binaryToByteStream, ByteStream, trackProgress } from '@sqlite-engine/streams';

/**
 * Check if a file exists in the OPFS.
 *
 * @param path The path to the file.
 * @returns Promise resolving a boolean indicating whether the file exists.
 */
const pathExists = async (path: string): Promise<boolean> => {
  // biome-ignore lint/performance/useTopLevelRegex: <explanation>
  const parts = path.replace(/^\/+/, '').split('/');
  const name = parts.pop()!;

  let dir = await navigator.storage.getDirectory();

  for (const part of parts) {
    try {
      dir = await dir.getDirectoryHandle(part, { create: false });
    } catch (err) {
      console.warn(err);
      return false;
    }
  }

  let exists = false;

  // Check if a directory at the provided path exists.
  try {
    await dir.getDirectoryHandle(name, { create: false });
    exists = true;
  } catch (err) {
    if (
      err instanceof DOMException &&
      (err.name === 'NotFoundError' || err.name === 'TypeMismatchError')
    ) {
      exists = false;
    } else {
      throw err;
    }
  }

  // Check if a file at the provided path exists.
  try {
    await dir.getFileHandle(name, { create: false });
    exists = true;
  } catch (err) {
    if (
      err instanceof DOMException &&
      (err.name === 'NotFoundError' || err.name === 'TypeMismatchError')
    ) {
      exists = false;
    } else {
      throw err;
    }
  }

  return exists;
};

export const fileSize = async (path: string): Promise<number> => {
  // biome-ignore lint/performance/useTopLevelRegex: <explanation>
  const parts = path.replace(/^\/+/, '').split('/');
  const name = parts.pop()!;

  let dir = await navigator.storage.getDirectory();
  for (const part of parts) {
    dir = await dir.getDirectoryHandle(part, { create: false });
  }

  const file = await (await dir.getFileHandle(name, { create: false })).getFile();

  return file.size;
};

export async function listDirectories(path = '/') {
  // biome-ignore lint/performance/useTopLevelRegex: <explanation>
  const parts = path.replace(/^\/+/, '').split('/').filter(Boolean);

  let dir = await navigator.storage.getDirectory();
  for (const part of parts) {
    dir = await dir.getDirectoryHandle(part, { create: false });
  }

  const subdirs = new Array<string>();

  for await (const [name, handle] of dir.entries()) {
    if (handle.kind === 'directory') subdirs.push(name);
  }

  return subdirs;
}

export const writeFile = async (path: string, data: ByteStream) => {
  // biome-ignore lint/performance/useTopLevelRegex: <explanation>
  const parts = path.replace(/^\/+/, '').split('/');
  const name = parts.pop()!;

  let dir = await navigator.storage.getDirectory();
  for (const part of parts) {
    dir = await dir.getDirectoryHandle(part, { create: true });
  }

  const handle = await dir.getFileHandle(name, { create: true });
  const writable = await handle.createWritable();

  // Write the ByteStream in chunks to avoid loading the entire file into memory.
  const reader = data.stream.getReader();

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value) {
        await writable.write(value);
      }
    }
  } finally {
    await writable.close();
  }

  return handle;
};

export const readFile = async (path: string): Promise<ByteStream> => {
  // biome-ignore lint/performance/useTopLevelRegex: <explanation>
  const parts = path.replace(/^\/+/, '').split('/');
  const name = parts.pop()!;

  let dir = await navigator.storage.getDirectory();
  for (const part of parts) {
    dir = await dir.getDirectoryHandle(part, { create: false });
  }

  const file = await (await dir.getFileHandle(name)).getFile();

  return new ByteStream(file.stream(), {
    length: file.size,
  });
};

export const deletePath = async (path: string): Promise<void> => {
  // biome-ignore lint/performance/useTopLevelRegex: <explanation>
  const parts = path.replace(/^\/+/, '').split('/');

  if (parts.length === 0) return;

  let dir = await navigator.storage.getDirectory();

  if (parts.length === 1) {
    await dir.removeEntry(parts[0]!, { recursive: true });
    return;
  }

  const name = parts.pop()!;
  for (const part of parts) {
    dir = await dir.getDirectoryHandle(part, { create: false });
  }

  await dir.removeEntry(name, { recursive: true });
};

export type OpfsStorageConfig = {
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

export class OpfsStorage extends Storage {
  public static readonly name = 'opfs-storage';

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

  constructor(config: OpfsStorageConfig) {
    super();

    this.driver = config.driver;
    this.events = config.events ?? null;
    this.logger = config.logger ?? null;

    this.connections = new Map<string, Connection>();
    this.pending = new Map<string, Array<Promise<unknown>>>();
  }

  public async start(opts?: {
    trace?: Trace | null | undefined;
  }): Promise<this> {
    return new Promise((resolve, reject) => {
      const trace = opts?.trace ?? crypto.randomUUID();
      const operation = new Operation({
        type: StorageStartEvent.type,
        trace,
      });

      // Check if the OPFS is available.
      if (
        !('storage' in navigator) ||
        typeof navigator.storage?.getDirectory !== 'function'
      )
        return reject(new Error('OPFS is not available in the current environment!'));

      this.logger?.info(
        `[${OpfsStorage.name}] [${formatDuration(operation.duration)}] started \`OpfsStorage\` instance`,
        {
          labels: {
            component_name: OpfsStorage.name,
          },
          metadata: {
            trace_id: trace,
          },
        },
      );

      this.events?.emit(StorageStartEvent.type, new StorageStartEvent({ trace }));

      resolve(this);
    });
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
      `[${OpfsStorage.name}] [${formatDuration(operation.duration)}] stopped \`OpfsStorage\` instance`,
      {
        labels: {
          component_name: OpfsStorage.name,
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
    if (resource.parent && !(await pathExists(resource.parent.path)))
      throw new ResourceNotFoundError(resource.parent);

    const path = resource.path;
    const file = `${path}/db.sqlite`;

    // Check if the Resource already exists.
    if (await pathExists(file)) throw new ResourceExistsError(resource);

    switch (true) {
      case contents instanceof ByteStream: {
        const stream = trackProgress(contents, {
          progress: ({ processed, total, percent, duration, eta }) => {
            this.logger?.info(
              `[${OpfsStorage.name}] [${formatDuration(duration)}] wrote ${formatBytes(processed)}/${formatBytes(total)} to OPFS (${percent.toFixed(2)}%${eta ? `, ${formatDuration(eta)} remaining` : ''})`,
              {
                labels: {
                  component_name: OpfsStorage.name,
                  resource_key: resource.key,
                },
                metadata: {
                  trace_id: trace,
                },
              },
            );
          },
        });

        await writeFile(file, stream);

        break;
      }

      case contents instanceof Uint8Array: {
        await writeFile(file, binaryToByteStream(contents));

        break;
      }

      case contents instanceof Selector: {
        const source = `${contents.path}/db.sqlite`;

        // Check if the source exists.
        if (!(await pathExists(source))) throw new ResourceNotFoundError(contents);

        await writeFile(file, await readFile(source));

        break;
      }

      case contents instanceof Resource: {
        const source = `${contents.selector.path}/db.sqlite`;

        // Check if the source exists.
        if (!(await pathExists(source)))
          throw new ResourceNotFoundError(contents.selector);

        await writeFile(file, await readFile(source));

        break;
      }

      default:
        throw new Error(
          'Contents must be provided either as `ByteStream`, `Uint8Array`, `Selector` or `Resource`',
        );
    }

    const connection = await this.driver.open(file, { trace });

    this.connections.set(resource.key, connection);

    const res = new Resource({
      selector: resource,
      storage: this,
    });

    this.logger?.info(
      `[${OpfsStorage.name}] [${formatDuration(operation.duration)}] created ${resource.name}`,
      {
        labels: {
          component_name: OpfsStorage.name,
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
    if (parent && !(await pathExists(parent.path)))
      throw new ResourceNotFoundError(parent);

    const results = new Array<Selector>();

    const scan = async (dir: string) => await listDirectories(dir);

    const path = parent ? `${parent.path}/` : '/';
    if (!(await pathExists(path))) return results;

    for (const { path: segment, name: type } of RESOURCE_TYPES) {
      const prefix = parent ? `${parent.path}/${segment}/` : `${segment}/`;

      // If the directory does not exist, return immediately.
      if (!(await pathExists(prefix))) continue;

      const resources = await scan(prefix);

      for (const resource of resources) {
        if (!(await pathExists(`${prefix}${resource}/db.sqlite`))) continue;

        results.push(new Selector({ type, id: resource, parent: opts?.parent }));
      }
    }

    this.logger?.info(
      `[${OpfsStorage.name}] [${formatDuration(operation.duration)}] listed ${results.length} resources`,
      {
        labels: {
          component_name: OpfsStorage.name,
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

    const res = await pathExists(`${resource.path}/db.sqlite`);

    this.logger?.info(
      `[${OpfsStorage.name}] [${formatDuration(operation.duration)}] checked if ${resource.name} exists`,
      {
        labels: {
          component_name: OpfsStorage.name,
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

    const file = `${resource.path}/db.sqlite`;

    // Check if the Resource exists.
    if (!(await pathExists(file))) throw new ResourceNotFoundError(resource);

    const res = new Resource({
      selector: resource,
      storage: this,
    });

    this.logger?.info(
      `[${OpfsStorage.name}] [${formatDuration(operation.duration)}] retrieved ${resource.name}`,
      {
        labels: {
          component_name: OpfsStorage.name,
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

    const file = `${resource.path}/db.sqlite`;
    if (!(await pathExists(file))) throw new ResourceNotFoundError(resource);

    // If a `Connection` instance for the Resource is open, retrieve the size
    // from it directly. If not, get the size through the file system.
    const size = this.connections.has(resource.key)
      ? this.connections.get(resource.key)!.getSize()
      : await fileSize(file);

    this.logger?.info(
      `[${OpfsStorage.name}] [${formatDuration(operation.duration)}] retrieved size of ${resource.name}`,
      {
        labels: {
          component_name: OpfsStorage.name,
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

    const file = `${resource.path}/db.sqlite`;
    if (!(await pathExists(file))) throw new ResourceNotFoundError(resource);

    // If a `Connection` instance for the Resource is open, retrieve the contents
    // from it directly. If not, get the contents through the file system.
    const contents = this.connections.has(resource.key)
      ? await this.connections.get(resource.key)!.getContents()
      : await readFile(file);

    this.logger?.info(
      `[${OpfsStorage.name}] [${formatDuration(operation.duration)}] retrieved contents of ${resource.name} (${formatBytes(contents.length)} bytes)`,
      {
        labels: {
          component_name: OpfsStorage.name,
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

    const file = `${resource.path}/db.sqlite`;

    // Check if the Resource exists.
    if (!(await this.has(resource, { trace }))) throw new ResourceNotFoundError(resource);

    // Await pending operations for the Resource.
    await Promise.all(this.pending.get(resource.key) ?? []);

    // If a `Connection` instance for the Resource is open, close it.
    if (this.connections.has(resource.key))
      await this.connections.get(resource.key)!.close();

    // Write the provided contents to the temporary file.
    switch (true) {
      case contents instanceof ByteStream: {
        const stream = trackProgress(contents, {
          progress: ({ processed, total, percent, duration, eta }) => {
            this.logger?.info(
              `[${OpfsStorage.name}] [${formatDuration(duration)}] wrote ${formatBytes(processed)}/${formatBytes(total)} to OPFS (${percent.toFixed(2)}%${eta ? `, ${formatDuration(eta)} remaining` : ''})`,
              {
                labels: {
                  component_name: OpfsStorage.name,
                  resource_key: resource.key,
                },
                metadata: {
                  trace_id: trace,
                },
              },
            );
          },
        });

        await writeFile(file, stream);

        break;
      }

      case contents instanceof Uint8Array: {
        await writeFile(file, binaryToByteStream(contents));

        break;
      }

      case contents instanceof Selector: {
        const source = `${contents.path}/db.sqlite`;

        if (!(await pathExists(source))) throw new ResourceNotFoundError(contents);

        await writeFile(file, await readFile(source));

        break;
      }

      case contents instanceof Resource: {
        const source = `${contents.selector.path}/db.sqlite`;

        if (!(await pathExists(source)))
          throw new ResourceNotFoundError(contents.selector);

        await writeFile(file, await readFile(source));

        break;
      }

      default:
        throw new Error(
          'Contents must be provided either as `ByteStream`, `Uint8Array`, `Selector` or `Resource`',
        );
    }

    // Open a new `Connection` for the Resource.
    const connection = await this.driver.open(file, { trace });

    this.connections.set(resource.key, connection);

    this.logger?.info(
      `[${OpfsStorage.name}] [${formatDuration(operation.duration)}] updated contents of ${resource.name}`,
      {
        labels: {
          component_name: OpfsStorage.name,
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

    const file = `${resource.path}/db.sqlite`;
    if (!(await pathExists(file))) throw new ResourceNotFoundError(resource);

    // If a `Connection` instance for the Resource is open, use it to execute
    // the query. If not, open a new one.
    const connection = this.connections.has(resource.key)
      ? this.connections.get(resource.key)!
      : await this.driver.open(file, { trace });

    const result = await connection.query(query, {
      trace,
    });

    this.logger?.info(
      `[${OpfsStorage.name}] [${formatDuration(operation.duration)}] queried ${resource.name}`,
      {
        labels: {
          component_name: OpfsStorage.name,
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

    // If a `Connection` instance for the Resource is open, close it.
    if (this.connections.has(resource.key))
      await this.connections.get(resource.key)!.close();

    this.logger?.info(
      `[${OpfsStorage.name}] [${formatDuration(operation.duration)}] freed ${resource.name}`,
      {
        labels: {
          component_name: OpfsStorage.name,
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
    if (!(await pathExists(`${resource.path}/db.sqlite`)))
      throw new ResourceNotFoundError(resource);

    // Await pending operations for the Resource.
    await Promise.all(this.pending.get(resource.key) ?? []);

    // If a `Connection` instance for the Resource is open, close it.
    if (this.connections.has(resource.key))
      await this.connections.get(resource.key)!.close();

    // Remove the file from the OPFS.
    await deletePath(resource.path);

    this.logger?.info(
      `[${OpfsStorage.name}] [${formatDuration(operation.duration)}] deleted ${resource.name}`,
      {
        labels: {
          component_name: OpfsStorage.name,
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
