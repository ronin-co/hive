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
  Branch,
  BranchDescriptor,
  type BranchFilter,
  Database,
  DatabaseDescriptor,
  type DatabaseFilter,
  type Driver,
  type EventEmitter,
  type EventMap,
  type Logger,
  Operation,
  type Query,
  ResourceBranchEvent,
  type ResourceDescriptor,
  ResourceExistsError,
  type ResourceFilter,
  ResourceGetContentsEvent,
  ResourceGetHashEvent,
  ResourceGetSizeEvent,
  ResourceMergeEvent,
  ResourceNotFoundError,
  ResourceQueryEvent,
  ResourceRestoreEvent,
  ResourceSetContentsEvent,
  ResourceSnapshotEvent,
  type Row,
  Snapshot,
  SnapshotDescriptor,
  type SnapshotFilter,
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
  getDescriptorFromIdentifier,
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
                  ...operation.labels,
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
          ...operation.labels,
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
        .map((identifier) => getDescriptorFromIdentifier(identifier))
        .map((resource) => this.free(resource, opts)),
    );

    this.logger?.info(
      `[${DiskStorage.name}] [${operation.duration.toFixed(2)}ms] stopped \`DiskStorage\` instance`,
      {
        labels: {
          component_name: DiskStorage.name,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
        },
      },
    );

    this.events?.emit(StorageStopEvent.type, new StorageStopEvent({ trace }));

    return this;
  }

  public create(
    resource: DatabaseDescriptor,
    contents: Uint8Array,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<Database>;

  public create(
    resource: SnapshotDescriptor,
    contents: Uint8Array,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<Snapshot>;

  public create(
    resource: BranchDescriptor,
    contents: Uint8Array,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<Branch>;

  public async create(
    resource: ResourceDescriptor,
    contents: Uint8Array,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<Database | Snapshot | Branch> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: StorageCreateEvent.type,
      trace,
    });

    const dir = resolve(this.dir, resource.path);
    const file = resolve(dir, 'db.sqlite');

    // Check if the Resource already exists.
    if (this.bindings.has(resource.identifier) || (await exists(file)))
      throw new ResourceExistsError(resource);

    // Create the directory for the Resource.
    await mkdir(dir, { recursive: true });

    // Create the file for the Resource.
    await writeFile(file, contents);

    // Create a `Binding` instance for the Resource.
    const binding = await this.driver.bind(resource, file, {
      trace,
    });

    this.bindings.set(resource.identifier, binding);

    const res =
      resource.type === 'snapshot'
        ? new Snapshot({
            descriptor: resource,
            storage: this,
          })
        : resource.type === 'branch'
          ? new Branch({
              descriptor: resource,
              storage: this,
            })
          : new Database({
              descriptor: resource,
              storage: this,
            });

    this.logger?.info(
      `[${DiskStorage.name}] [${operation.duration.toFixed(2)}ms] created ${resource.name}`,
      {
        labels: {
          component_name: DiskStorage.name,
          ...resource.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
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

  public list(
    filter: DatabaseFilter,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<Array<DatabaseDescriptor>>;

  public list(
    filter: SnapshotFilter,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<Array<SnapshotDescriptor>>;

  public list(
    filter: BranchFilter,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<Array<BranchDescriptor>>;

  // biome-ignore lint/complexity/noExcessiveCognitiveComplexity: Negligible.
  public async list(
    filter: ResourceFilter,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<
    Array<DatabaseDescriptor> | Array<SnapshotDescriptor> | Array<BranchDescriptor>
  > {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: StorageListEvent.type,
      trace,
    });

    const results =
      filter.type === 'snapshot'
        ? new Array<SnapshotDescriptor>()
        : filter.type === 'branch'
          ? new Array<BranchDescriptor>()
          : new Array<DatabaseDescriptor>();

    // Utility to scan a directory and return all listed
    const scan = async (dir: string) =>
      readdir(dir, { withFileTypes: true }).then((contents) =>
        contents.filter((c) => c.isDirectory()).map((dir) => dir.name),
      );

    switch (filter.type) {
      case 'snapshot': {
        // Check if the `/databases/<database>/snapshots` directory exists.
        const path = resolve(this.dir, 'databases', filter.database.id, 'snapshots');
        if (!(await exists(path))) break;

        const database = new DatabaseDescriptor({
          id: filter.database.id,
        });

        // Scan the `/databases/<database>/snapshots` directory.
        const paths = await scan(path);

        // For every returned path, check if it contains a `db.sqlite` file.
        for (const path of paths) {
          if (!(await exists(resolve(path, 'db.sqlite')))) continue;
          (results as Array<SnapshotDescriptor>).push(
            new SnapshotDescriptor({ id: path, database }),
          );
        }

        break;
      }

      case 'branch': {
        // Check if the `/databases/<database>/branches` directory exists.
        const path = resolve(this.dir, 'databases', filter.database.id, 'branches');
        if (!(await exists(path))) break;

        const database = new DatabaseDescriptor({
          id: filter.database.id,
        });

        // Scan the `/databases/<database>/branches` directory.
        const paths = await scan(path);

        // For every returned path, check if it contains a `db.sqlite` file.
        for (const path of paths) {
          if (!(await exists(resolve(path, 'db.sqlite')))) continue;
          (results as Array<BranchDescriptor>).push(
            new BranchDescriptor({ id: path, database }),
          );
        }

        break;
      }

      default: {
        // Check if the `/databases` directory exists.
        const path = resolve(this.dir, 'databases');
        if (!(await exists(path))) break;

        // Scan the `/databases` directory.
        const paths = await scan(path);

        // For every returned path, check if it contains a `db.sqlite` file.
        for (const path of paths) {
          if (!(await exists(resolve(path, 'db.sqlite')))) continue;
          (results as Array<DatabaseDescriptor>).push(
            new DatabaseDescriptor({ id: path }),
          );
        }

        break;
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
          ...operation.labels,
        },
      },
    );

    this.events?.emit(
      StorageListEvent.type,
      new StorageListEvent({
        trace,
        filter,
        results: results.length,
      }),
    );

    return results;
  }

  public async has(
    resource: ResourceDescriptor,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<boolean> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: StorageHasEvent.type,
      trace,
    });

    const res =
      this.bindings.has(resource.identifier) ||
      (await exists(resolve(this.dir, resource.path, 'db.sqlite')));

    this.logger?.info(
      `[${DiskStorage.name}] [${operation.duration.toFixed(2)}ms] checked if ${resource.name} exists`,
      {
        labels: {
          component_name: DiskStorage.name,
          ...resource.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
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

  public get(
    resource: DatabaseDescriptor,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<Database>;

  public get(
    resource: SnapshotDescriptor,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<Snapshot>;

  public get(
    resource: BranchDescriptor,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<Branch>;

  public async get(
    resource: ResourceDescriptor,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<Database | Snapshot | Branch> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: StorageGetEvent.type,
      trace,
    });

    const file = resolve(this.dir, resource.path, 'db.sqlite');

    // Check if the Resource exists.
    if (!(this.bindings.has(resource.identifier) || (await exists(file))))
      throw new ResourceNotFoundError(resource);

    const binding =
      this.bindings.get(resource.identifier) ??
      (await this.driver.bind(resource, file, {
        trace,
      }));

    this.bindings.set(resource.identifier, binding);

    const res =
      resource.type === 'snapshot'
        ? new Snapshot({
            descriptor: resource,
            storage: this,
          })
        : resource.type === 'branch'
          ? new Branch({
              descriptor: resource,
              storage: this,
            })
          : new Database({
              descriptor: resource,
              storage: this,
            });

    this.logger?.info(
      `[${DiskStorage.name}] [${operation.duration.toFixed(2)}ms] retrieved ${resource.name}`,
      {
        labels: {
          component_name: DiskStorage.name,
          ...resource.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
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
    resource: ResourceDescriptor,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<number> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: ResourceGetSizeEvent.type,
      trace,
    });

    const file = resolve(this.dir, resource.path, 'db.sqlite');
    if (!(await exists(file))) throw new ResourceNotFoundError(resource);

    const { size } = await stat(file);

    this.logger?.info(
      `[${DiskStorage.name}] [${operation.duration.toFixed(2)}ms] retrieved size of ${resource.name}`,
      {
        labels: {
          component_name: DiskStorage.name,
          ...resource.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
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
    resource: ResourceDescriptor,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<string> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: ResourceGetHashEvent.type,
      trace,
    });

    const file = resolve(this.dir, resource.path, 'db.sqlite');

    // Check if the Resource exists.
    if (!(this.bindings.has(resource.identifier) || (await exists(file))))
      throw new ResourceNotFoundError(resource);

    const binding =
      this.bindings.get(resource.identifier) ??
      (await this.driver.bind(resource, file, {
        trace,
      }));

    this.bindings.set(resource.identifier, binding);

    const hash = await binding.getHash();

    this.logger?.info(
      `[${DiskStorage.name}] [${operation.duration.toFixed(2)}ms] retrieved hash of ${resource.name}`,
      {
        labels: {
          component_name: DiskStorage.name,
          ...resource.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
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
    resource: ResourceDescriptor,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<Uint8Array> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: ResourceGetContentsEvent.type,
      trace,
    });

    const file = resolve(this.dir, resource.path, 'db.sqlite');
    if (!(await exists(file))) throw new ResourceNotFoundError(resource);

    const contents = await readFile(file).then((buffer) => new Uint8Array(buffer));

    this.logger?.info(
      `[${DiskStorage.name}] [${operation.duration.toFixed(2)}ms] retrieved contents of ${resource.name}`,
      {
        labels: {
          component_name: DiskStorage.name,
          ...resource.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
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
    resource: ResourceDescriptor,
    contents: Uint8Array,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: ResourceSetContentsEvent.type,
      trace,
    });

    const file = resolve(this.dir, resource.path, 'db.sqlite');

    // Check if the Resource exists.
    if (!(this.bindings.has(resource.identifier) || (await exists(file))))
      throw new ResourceNotFoundError(resource);

    // If a `Binding` instance is currently open, close it.
    const binding = this.bindings.get(resource.identifier);
    if (binding) {
      await binding.close({ trace });
      this.bindings.delete(resource.identifier);
    }

    await writeFile(file, contents);

    this.logger?.info(
      `[${DiskStorage.name}] [${operation.duration.toFixed(2)}ms] set contents of ${resource.name}`,
      {
        labels: {
          component_name: DiskStorage.name,
          ...resource.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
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
    resource: ResourceDescriptor,
    query: Query,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<StatementResult<T>> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: ResourceQueryEvent.type,
      trace,
    });

    const file = resolve(this.dir, resource.path, 'db.sqlite');
    if (!(this.bindings.has(resource.identifier) || (await exists(file))))
      throw new ResourceNotFoundError(resource);

    const binding =
      this.bindings.get(resource.identifier) ??
      (await this.driver.bind(resource, file, {
        trace,
      }));

    this.bindings.set(resource.identifier, binding);

    const result = await binding.query(query, {
      trace,
    });

    this.logger?.info(
      `[${DiskStorage.name}] [${operation.duration.toFixed(2)}ms] queried ${resource.name}`,
      {
        labels: {
          component_name: DiskStorage.name,
          ...resource.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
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
    resource: ResourceDescriptor,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: StorageFreeEvent.type,
      trace,
    });

    const binding = this.bindings.get(resource.identifier);
    if (binding) {
      await binding.close({ trace });
      this.bindings.delete(resource.identifier);
    }

    this.logger?.info(
      `[${DiskStorage.name}] [${operation.duration.toFixed(2)}ms] freed ${resource.name}`,
      {
        labels: {
          component_name: DiskStorage.name,
          ...resource.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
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
    resource: ResourceDescriptor,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: StorageDeleteEvent.type,
      trace,
    });

    const file = resolve(this.dir, resource.path, 'db.sqlite');

    // Check if the Resource exists.
    if (!(this.bindings.has(resource.identifier) || (await exists(file))))
      throw new ResourceNotFoundError(resource);

    const binding = this.bindings.get(resource.identifier);
    if (binding) {
      await binding.close({ trace });
      this.bindings.delete(resource.identifier);
    }

    await unlink(file);

    this.logger?.info(
      `[${DiskStorage.name}] [${operation.duration.toFixed(2)}ms] deleted ${resource.name}`,
      {
        labels: {
          component_name: DiskStorage.name,
          ...resource.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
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

  public async snapshot(
    source: DatabaseDescriptor,
    target: SnapshotDescriptor,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: ResourceSnapshotEvent.type,
      trace,
    });

    const sourcePath = resolve(this.dir, source.path, 'db.sqlite');
    const targetPath = resolve(this.dir, target.path, 'db.sqlite');

    if (!(await exists(sourcePath))) throw new ResourceNotFoundError(source);
    if (await exists(targetPath)) throw new ResourceExistsError(target);

    await copyFile(sourcePath, targetPath);

    this.logger?.info(
      `[${DiskStorage.name}] [${operation.duration.toFixed(2)}ms] created ${target.name}`,
      {
        labels: {
          component_name: DiskStorage.name,
          ...target.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
        },
      },
    );

    this.events?.emit(
      ResourceSnapshotEvent.type,
      new ResourceSnapshotEvent({
        trace,
        database: source,
        snapshot: target,
      }),
    );
  }

  public async restore(
    source: SnapshotDescriptor,
    target: DatabaseDescriptor,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: ResourceRestoreEvent.type,
      trace,
    });

    const sourcePath = resolve(this.dir, source.path, 'db.sqlite');
    const targetPath = resolve(this.dir, target.path, 'db.sqlite');

    if (!(await exists(sourcePath))) throw new ResourceNotFoundError(source);
    if (!(await exists(targetPath))) throw new ResourceNotFoundError(target);

    await copyFile(sourcePath, targetPath);

    this.logger?.info(
      `[${DiskStorage.name}] [${operation.duration.toFixed(2)}ms] restored ${source.name}`,
      {
        labels: {
          component_name: DiskStorage.name,
          ...source.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
        },
      },
    );

    this.events?.emit(
      ResourceRestoreEvent.type,
      new ResourceRestoreEvent({
        trace,
        database: target,
        snapshot: source,
      }),
    );
  }

  public async branch(
    source: DatabaseDescriptor,
    target: BranchDescriptor,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: ResourceBranchEvent.type,
      trace,
    });

    const sourcePath = resolve(this.dir, source.path, 'db.sqlite');
    const targetPath = resolve(this.dir, target.path, 'db.sqlite');

    if (!(await exists(sourcePath))) throw new ResourceNotFoundError(source);
    if (await exists(targetPath)) throw new ResourceExistsError(target);

    await copyFile(sourcePath, targetPath);

    this.logger?.info(
      `[${DiskStorage.name}] [${operation.duration.toFixed(2)}ms] created ${target.name}`,
      {
        labels: {
          component_name: DiskStorage.name,
          ...target.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
        },
      },
    );

    this.events?.emit(
      ResourceBranchEvent.type,
      new ResourceBranchEvent({
        trace,
        database: source,
        branch: target,
      }),
    );
  }

  public async merge(
    source: BranchDescriptor,
    target: DatabaseDescriptor,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      type: ResourceMergeEvent.type,
      trace,
    });

    const sourcePath = resolve(this.dir, source.path, 'db.sqlite');
    const targetPath = resolve(this.dir, target.path, 'db.sqlite');

    if (!(await exists(sourcePath))) throw new ResourceNotFoundError(source);
    if (!(await exists(targetPath))) throw new ResourceNotFoundError(target);

    await copyFile(sourcePath, targetPath);

    this.logger?.info(
      `[${DiskStorage.name}] [${operation.duration.toFixed(2)}ms] merged ${source.name}`,
      {
        labels: {
          component_name: DiskStorage.name,
          ...source.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
        },
      },
    );

    this.events?.emit(
      ResourceMergeEvent.type,
      new ResourceMergeEvent({
        trace,
        database: target,
        branch: source,
      }),
    );
  }
}
