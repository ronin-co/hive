import {
  copyFile,
  exists,
  mkdir,
  readFile,
  readdir,
  stat,
  unlink,
  writeFile,
} from 'node:fs/promises';
import { resolve } from 'node:path';
import {
  type Binding,
  type Driver,
  type EventEmitter,
  type EventMap,
  type Logger,
  Operation,
  type Query,
  Resource,
  RESOURCE_TYPES,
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
   * Map containing references to all open Bindings.
   */
  private readonly bindings: Map<string, Binding>;

  constructor(config: DiskStorageConfig) {
    super();

    this.dir = resolve(config.dir);
    this.driver = config.driver;
    this.events = config.events ?? null;
    this.logger = config.logger ?? null;

    this.bindings = new Map<string, Binding>();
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
              `[${DiskStorage.name}] [${operation.duration.toFixed(2)}ms] prepared directory \`${this.dir}\``,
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
      `[${DiskStorage.name}] [${operation.duration.toFixed(2)}ms] started \`DiskStorage\` instance`,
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

    await Promise.all(
      this.bindings
        .keys()
        .map((key) => Selector.fromKey(key))
        .map((selector) => this.free(selector, opts)),
    );

    this.logger?.info(
      `[${DiskStorage.name}] [${operation.duration.toFixed(2)}ms] stopped \`DiskStorage\` instance`,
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

    const dir = resolve(this.dir, selector.path);
    const file = resolve(dir, 'db.sqlite');

    // Check if the Resource already exists.
    if (this.bindings.has(selector.key) || (await exists(file)))
      throw new ResourceExistsError(selector);

    // Create the directory for the Resource.
    await mkdir(dir, { recursive: true });

    // Place the contents of the Resource on disk.
    if (contents instanceof Uint8Array) {
      await writeFile(file, contents);
    } else {
      const sourcePath = resolve(this.dir, contents.path, 'db.sqlite');
      if (!(await exists(sourcePath))) throw new ResourceNotFoundError(contents);

      await copyFile(sourcePath, file);
    }

    // Create a `Binding` instance for the Resource.
    const binding = await this.driver.bind(selector, file, {
      trace,
    });

    this.bindings.set(selector.key, binding);

    const resource = new Resource({
      selector,
      storage: this,
    });

    this.logger?.info(
      `[${DiskStorage.name}] [${operation.duration.toFixed(2)}ms] created ${selector.name}`,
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

    return resource;
  }

  public async list(opts?: {
    parent?: Selector | null | undefined;
    trace?: Trace | null | undefined;
  }): Promise<Array<Selector>> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: StorageListEvent.type,
      trace,
    });

    const parent = opts?.parent ?? null;

    const results = new Array<Selector>();

    // Utility to scan a directory and return all listed
    const scan = async (dir: string) =>
      readdir(dir, { withFileTypes: true }).then((contents) =>
        contents.filter((c) => c.isDirectory()).map((dir) => dir.name),
      );

    const path = opts?.parent ? resolve(this.dir, opts.parent.path) : this.dir;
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
      `[${DiskStorage.name}] [${operation.duration.toFixed(2)}ms] listed ${results.length} resources`,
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
        parent: opts?.parent ?? null,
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

    const res =
      this.bindings.has(selector.key) ||
      (await exists(resolve(this.dir, selector.path, 'db.sqlite')));

    this.logger?.info(
      `[${DiskStorage.name}] [${operation.duration.toFixed(2)}ms] checked if ${selector.name} exists`,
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

  public async get(
    selector: Selector,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<Resource> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: StorageGetEvent.type,
      trace,
    });

    const file = resolve(this.dir, selector.path, 'db.sqlite');

    // Check if the Resource exists.
    if (!(this.bindings.has(selector.key) || (await exists(file))))
      throw new ResourceNotFoundError(selector);

    const binding =
      this.bindings.get(selector.key) ??
      (await this.driver.bind(selector, file, {
        trace,
      }));

    this.bindings.set(selector.key, binding);

    const resource = new Resource({
      selector,
      storage: this,
    });

    this.logger?.info(
      `[${DiskStorage.name}] [${operation.duration.toFixed(2)}ms] retrieved ${selector.name}`,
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

    return resource;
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

    const file = resolve(this.dir, selector.path, 'db.sqlite');
    if (!(await exists(file))) throw new ResourceNotFoundError(selector);

    const { size } = await stat(file);

    this.logger?.info(
      `[${DiskStorage.name}] [${operation.duration.toFixed(2)}ms] retrieved size of ${selector.name}`,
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

  public async getHash(
    selector: Selector,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<string> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: ResourceGetHashEvent.type,
      trace,
    });

    const file = resolve(this.dir, selector.path, 'db.sqlite');

    // Check if the Resource exists.
    if (!(this.bindings.has(selector.key) || (await exists(file))))
      throw new ResourceNotFoundError(selector);

    const binding =
      this.bindings.get(selector.key) ??
      (await this.driver.bind(selector, file, {
        trace,
      }));

    this.bindings.set(selector.key, binding);

    const hash = await binding.getHash();

    this.logger?.info(
      `[${DiskStorage.name}] [${operation.duration.toFixed(2)}ms] retrieved hash of ${selector.name}`,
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
      ResourceGetHashEvent.type,
      new ResourceGetHashEvent({
        trace,
        resource: selector,
      }),
    );

    return hash;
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

    const file = resolve(this.dir, selector.path, 'db.sqlite');
    if (!(await exists(file))) throw new ResourceNotFoundError(selector);

    const contents = await readFile(file).then((buffer) => new Uint8Array(buffer));

    this.logger?.info(
      `[${DiskStorage.name}] [${operation.duration.toFixed(2)}ms] retrieved contents of ${selector.name}`,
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
    selector: Selector,
    contents: Uint8Array | Selector,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: ResourceSetContentsEvent.type,
      trace,
    });

    const file = resolve(this.dir, selector.path, 'db.sqlite');

    // Check if the Resource exists.
    if (!(this.bindings.has(selector.key) || (await exists(file))))
      throw new ResourceNotFoundError(selector);

    // If a `Binding` instance is currently open, close it.
    const binding = this.bindings.get(selector.key);
    if (binding) {
      await binding.close({ trace });
      this.bindings.delete(selector.key);
    }

    // Replace the contents of the Resource on disk.
    if (contents instanceof Uint8Array) {
      await writeFile(file, contents);
    } else {
      const sourcePath = resolve(this.dir, contents.path, 'db.sqlite');
      if (!(await exists(sourcePath))) throw new ResourceNotFoundError(contents);

      await copyFile(sourcePath, file);
    }

    this.logger?.info(
      `[${DiskStorage.name}] [${operation.duration.toFixed(2)}ms] updated contents of ${selector.name}`,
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
    selector: Selector,
    query: Query,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<StatementResult<T>> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: ResourceQueryEvent.type,
      trace,
    });

    const file = resolve(this.dir, selector.path, 'db.sqlite');
    if (!(this.bindings.has(selector.key) || (await exists(file))))
      throw new ResourceNotFoundError(selector);

    const binding =
      this.bindings.get(selector.key) ??
      (await this.driver.bind(selector, file, {
        trace,
      }));

    this.bindings.set(selector.key, binding);

    const result = await binding.query(query, {
      trace,
    });

    this.logger?.info(
      `[${DiskStorage.name}] [${operation.duration.toFixed(2)}ms] queried ${selector.name}`,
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

    const binding = this.bindings.get(selector.key);
    if (binding) {
      await binding.close({ trace });
      this.bindings.delete(selector.key);
    }

    this.logger?.info(
      `[${DiskStorage.name}] [${operation.duration.toFixed(2)}ms] freed ${selector.name}`,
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

    const file = resolve(this.dir, selector.path, 'db.sqlite');

    // Check if the Resource exists.
    if (!(this.bindings.has(selector.key) || (await exists(file))))
      throw new ResourceNotFoundError(selector);

    const binding = this.bindings.get(selector.key);
    if (binding) {
      await binding.close({ trace });
      this.bindings.delete(selector.key);
    }

    await unlink(file);

    this.logger?.info(
      `[${DiskStorage.name}] [${operation.duration.toFixed(2)}ms] deleted ${selector.name}`,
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
