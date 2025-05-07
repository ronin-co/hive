import { ObjectNotFoundError, S3Client, type S3ClientConfig } from '@/lib/client';
import {
  type Binding,
  Branch,
  BranchDescriptor,
  type BranchFilter,
  Database,
  DatabaseDescriptor,
  type DatabaseFilter,
  type Driver,
  ErrorEvent,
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
  isWrite,
} from '@sqlite-engine/sdk';

export type S3StorageConfig = {
  /**
   * S3 configuration.
   */
  s3: S3ClientConfig;

  /**
   * `Driver` instance to use for creating `Binding` instances for
   * managed Resources.
   */
  driver: Driver;

  /**
   * `Logger` instance to use for logging.
   */
  logger?: Logger | null | undefined;

  /**
   * `EventEmitter` instance to emit events through.
   */
  events?: EventEmitter<EventMap> | null | undefined;

  /**
   * Maximum duration in milliseconds between a Resource having been modified
   * for the first time since the last synchronization and it being
   * automatically synchronized.
   *
   * @default 900_000 // 15 * 60 * 1000, equal to 15 minutes.
   */
  maxUnsyncedDuration?: number | null | undefined;

  /**
   * Maximum number of modifications performed on a Resource before it is
   * automatically synchronized.
   *
   * @default 1_000
   */
  maxUnsyncedModifications?: number | null | undefined;

  /**
   * Interval in milliseconds at which the internal synchronization
   * timer triggers synchronization.
   *
   * @default 5_000
   */
  syncInterval?: number | null | undefined;

  /**
   * Error handler to invoke when an error occurs inside of a background
   * synchronization operation.
   */
  onError?: ((event: ErrorEvent) => void) | null | undefined;
};

export class S3Storage extends Storage {
  public static readonly name = 's3-storage';

  /**
   * `S3Client` instance to use for interacting with the S3 API.
   */
  private readonly client: S3Client;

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
   * Maximum number of modifications performed on a Resource before it is
   * automatically synchronized.
   */
  private readonly maxUnsyncedModifications: number;

  /**
   * Maximum duration in milliseconds between a Resource having been modified
   * for the first time since the last synchronization and it being
   * automatically synchronized.
   */
  private readonly maxUnsyncedDuration: number;

  /**
   * Interval in milliseconds at which the internal synchronization
   * timer triggers synchronization.
   */
  private readonly syncInterval: number;

  /**
   * Error handler to invoke when an error occurs inside of a background
   * synchronization operation.
   */
  private readonly onError: ((event: ErrorEvent) => void) | null;

  /**
   * Map containing references to all open Bindings.
   */
  private readonly bindings: Map<string, Binding>;

  /**
   * Map keeping track of modifications for all open Bindings.
   */
  private readonly modifications: Map<
    string,
    {
      modifications: number;
      firstModification: number | null;
    }
  >;

  constructor(config: S3StorageConfig) {
    super();

    this.client = new S3Client({
      logger: this.logger,
      ...config.s3,
    });

    this.driver = config.driver;
    this.logger = config.logger ?? null;
    this.events = config.events ?? null;
    this.maxUnsyncedModifications = config.maxUnsyncedModifications ?? 1_000;
    this.maxUnsyncedDuration = config.maxUnsyncedDuration ?? 900_000;
    this.syncInterval = config.syncInterval ?? 5_000;
    this.onError = config.onError ?? null;

    this.bindings = new Map<string, Binding>();

    this.modifications = new Map<
      string,
      { modifications: number; firstModification: number | null }
    >();

    /**
     * Internal timer which periodically checks which managed Binding instances
     * have unsynchronized modifications older than the configured synchronization
     * interval and synchronizes them.
     */
    setInterval(() => this.synchronize(), this.syncInterval);
  }

  /**
   * Internal method to upload the binary contents of a Resource to S3.
   *
   * @param resource Resource to upload contents of.
   * @param opts Options for uploading the Resource.
   *
   * @return Promise resolving when the Resource has been uploaded.
   */
  private async upload(
    resource: ResourceDescriptor,
    opts?: {
      trace?: Trace | null | undefined;
      force?: boolean | null | undefined;
    },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    // If the Resource does not have any pending modifications, skip the upload.
    const state = this.modifications.get(resource.identifier)!;
    if (!state) return;

    const binding = this.bindings.get(resource.identifier);
    if (!binding) return;

    // Unless `force` is `true`, skip the upload if the number of modifications
    // is less than the configured maximum number of unsynchronized modifications.
    if (!opts?.force && state.modifications < this.maxUnsyncedModifications) return;

    // Unless `force` is `true`, skip the upload if the Resource has not been
    // modified for longer than the configured maximum duration between
    // modifications and the last synchronization.
    if (
      !opts?.force &&
      state.firstModification &&
      state.firstModification + this.maxUnsyncedDuration > Date.now()
    )
      return;

    const contents = await binding.getContents({ trace });

    await this.client.putObject(resource, contents, { trace });

    // Reset the modification state for the Resource.
    this.modifications.delete(resource.identifier);

    this.logger?.info(
      `[${S3Storage.name}] [${operation.duration.toFixed(2)}ms] persisted contents of ${resource.name}`,
      {
        labels: {
          component_name: S3Storage.name,
          ...resource.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
          s3_host: this.client.host,
          s3_bucket: this.client.bucket,
        },
      },
    );
  }

  /**
   * Internal method to synchronize all Bindings that have unsynchronized
   * modifications.
   *
   * @param opts Options for synchronizing the Bindings.
   *
   * @return Promise resolving when all Bindings have been synchronized.
   */
  private async synchronize(opts?: {
    trace?: Trace | null | undefined;
    force?: boolean | null | undefined;
  }): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const resources = new Array<ResourceDescriptor>();

    for (const [resource, state] of this.modifications.entries()) {
      // If `force` is `true`, always include the Resource.
      if (opts?.force) {
        resources.push(getDescriptorFromIdentifier(resource));
        continue;
      }

      // Only include the Resource if it has modifications to synchronize.
      if (!state.modifications) continue;

      // Only include the Resource if it is due for synchronization.
      if (
        state.firstModification &&
        state.firstModification + this.maxUnsyncedDuration > Date.now()
      )
        continue;

      resources.push(getDescriptorFromIdentifier(resource));
    }

    await Promise.all(
      resources.map((resource) =>
        this.upload(resource, { trace }).catch((err) => {
          const error = err instanceof Error ? err : new Error(String(err));

          this.logger?.error(
            `[${S3Storage.name}] [${operation.duration.toFixed(2)}ms] error during synchronization of ${resource.name}: ${error.message}`,
            {
              labels: {
                component_name: S3Storage.name,
                ...resource.labels,
              },
              metadata: {
                trace_id: trace,
                ...operation.labels,
                s3_host: this.client.host,
                s3_bucket: this.client.bucket,
              },
            },
          );

          this.onError?.(
            new ErrorEvent({
              trace,
              error,
            }),
          );
        }),
      ),
    );

    this.logger?.info(
      `[${S3Storage.name}] [${operation.duration.toFixed(2)}ms] synchronized ${resources.length} resources with s3`,
      {
        labels: {
          component_name: S3Storage.name,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
          s3_host: this.client.host,
          s3_bucket: this.client.bucket,
        },
      },
    );
  }

  public async start(opts?: {
    trace?: Trace | null | undefined;
    emit?: boolean | null | undefined;
  }): Promise<this> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    // Validate the configured S3 bucket is accessible.
    await this.client.headBucket({ trace }).catch((err) => {
      const error = err instanceof Error ? err : new Error(String(err));

      throw error;
    });

    this.logger?.info(
      `[${S3Storage.name}] [${operation.duration.toFixed(2)}ms] started \`S3Storage\` instance`,
      {
        labels: {
          component_name: S3Storage.name,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
          s3_host: this.client.host,
          s3_bucket: this.client.bucket,
        },
      },
    );

    if (opts?.emit !== false)
      this.events?.emit(StorageStartEvent.type, new StorageStartEvent({ trace }));

    return this;
  }

  public async stop(opts?: {
    trace?: Trace | null | undefined;
    emit?: boolean | null | undefined;
  }): Promise<this> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    // Free all currently open Bindings, causing them to be persisted to S3
    // before their resources are being freed.
    await Promise.all(
      Array.from(this.bindings.entries()).map(([resource]) =>
        this.free(getDescriptorFromIdentifier(resource), { trace }),
      ),
    );

    this.logger?.info(
      `[${S3Storage.name}] [${operation.duration.toFixed(2)}ms] stopped \`S3Storage\` instance`,
      {
        labels: {
          component_name: S3Storage.name,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
          s3_host: this.client.host,
          s3_bucket: this.client.bucket,
        },
      },
    );

    if (opts?.emit !== false)
      this.events?.emit(StorageStopEvent.type, new StorageStopEvent({ trace }));

    return this;
  }

  public create(
    resource: DatabaseDescriptor,
    contents: Uint8Array,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<Database>;

  public create(
    resource: SnapshotDescriptor,
    contents: Uint8Array,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<Snapshot>;

  public create(
    resource: BranchDescriptor,
    contents: Uint8Array,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<Branch>;

  public async create(
    resource: ResourceDescriptor,
    contents: Uint8Array,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<Database | Snapshot | Branch> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    // Check if the Resource already exists.
    if (await this.has(resource, { trace, emit: false }))
      throw new ResourceExistsError(resource);

    // Create a new `Binding` instance for the Resource.
    const binding = await this.driver.bind(resource, contents, { trace });
    this.bindings.set(resource.identifier, binding);

    // Upload the contents of the `Binding` instance to S3.
    await this.upload(resource, { trace });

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
      `[${S3Storage.name}] [${operation.duration.toFixed(2)}ms] created ${resource.name}`,
      {
        labels: {
          component_name: S3Storage.name,
          ...resource.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
          s3_host: this.client.host,
          s3_bucket: this.client.bucket,
        },
      },
    );

    if (opts?.emit !== false)
      this.events?.emit(
        StorageCreateEvent.type,
        new StorageCreateEvent({
          resource,
          trace,
        }),
      );

    return res;
  }

  public list(
    filter: DatabaseFilter,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<Array<DatabaseDescriptor>>;

  public list(
    filter: SnapshotFilter,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<Array<SnapshotDescriptor>>;

  public list(
    filter: BranchFilter,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<Array<BranchDescriptor>>;

  // biome-ignore lint/complexity/noExcessiveCognitiveComplexity: Negligible.
  public async list(
    filter: ResourceFilter,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<
    Array<DatabaseDescriptor> | Array<SnapshotDescriptor> | Array<BranchDescriptor>
  > {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const results = new Set<string>();

    switch (filter.type) {
      case 'snapshot': {
        const paths = await this.client
          .listObjects(
            `databases/${encodeURIComponent(filter.database.id)}/snapshots/`,
            '/',
            opts,
          )
          .then((paths) =>
            // Remove trailing slashes.
            paths.map((path) => (path.endsWith('/') ? path.slice(0, -1) : path)),
          );

        for (const path of paths) {
          try {
            const resource = SnapshotDescriptor.fromPath(path);
            results.add(resource.identifier);
          } catch (err) {
            // Errors are captured and handled via the background error handler
            // in order not to block the operation.
            const error = new Error(
              `Error deserializing \`SnapshotDescriptor\` from path \`${path}\`: ${err instanceof Error ? err.message : String(err)}`,
            );

            this.onError?.(
              new ErrorEvent({
                trace,
                error,
              }),
            );
          }
        }

        break;
      }

      case 'branch': {
        const paths = await this.client
          .listObjects(
            `databases/${encodeURIComponent(filter.database.id)}/branches/`,
            '/',
            opts,
          )
          .then((paths) =>
            // Remove trailing slashes.
            paths.map((path) => (path.endsWith('/') ? path.slice(0, -1) : path)),
          );

        for (const path of paths) {
          try {
            const resource = BranchDescriptor.fromPath(path);
            results.add(resource.identifier);
          } catch (err) {
            // Errors are captured and handled via the background error handler
            // in order not to block the operation.
            const error = new Error(
              `Error deserializing \`BranchDescriptor\` from path \`${path}\`: ${err instanceof Error ? err.message : String(err)}`,
            );

            this.onError?.(
              new ErrorEvent({
                trace,
                error,
              }),
            );
          }
        }

        break;
      }

      default: {
        const paths = await this.client
          .listObjects('databases/', '/', { trace })
          .then((paths) =>
            // Remove trailing slashes.
            paths.map((path) => (path.endsWith('/') ? path.slice(0, -1) : path)),
          );

        for (const path of paths) {
          try {
            const resource = DatabaseDescriptor.fromPath(path);
            results.add(resource.identifier);
          } catch (err) {
            // Errors are captured and handled via the background error handler
            // in order not to block the operation.
            const error = new Error(
              `Error deserializing \`DatabaseDescriptor\` from path \`${path}\`: ${err instanceof Error ? err.message : String(err)}`,
            );

            this.onError?.(
              new ErrorEvent({
                trace,
                error,
              }),
            );
          }
        }
      }
    }

    // Deserialize the deduplicated identifiers into `Resource` instances.
    const res =
      filter.type === 'snapshot'
        ? (Array.from(results)
            .map(getDescriptorFromIdentifier)
            .filter(({ type }) => type === 'snapshot') as Array<SnapshotDescriptor>)
        : filter.type === 'branch'
          ? (Array.from(results)
              .map(getDescriptorFromIdentifier)
              .filter(({ type }) => type === 'branch') as Array<BranchDescriptor>)
          : (Array.from(results)
              .map(getDescriptorFromIdentifier)
              .filter(({ type }) => type === 'database') as Array<DatabaseDescriptor>);

    this.logger?.info(
      `[${S3Storage.name}] [${operation.duration.toFixed(2)}ms] listed ${res.length} resources`,
      {
        labels: {
          component_name: S3Storage.name,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
          s3_host: this.client.host,
          s3_bucket: this.client.bucket,
        },
      },
    );

    if (opts?.emit !== false)
      this.events?.emit(
        StorageListEvent.type,
        new StorageListEvent({
          filter,
          results: res.length,
          trace,
        }),
      );

    return res;
  }

  public async has(
    resource: ResourceDescriptor,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<boolean> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    // Check if a Binding is currently open for the Resource.
    if (this.bindings.has(resource.identifier)) return true;

    // Check if the Resource exists in the S3 bucket.
    const exists = await this.client
      .headObject(resource, { trace })
      .then(() => true)
      .catch((err) => {
        if (err instanceof ObjectNotFoundError) return false;
        throw err;
      });

    this.logger?.info(
      `[${S3Storage.name}] [${operation.duration.toFixed(2)}ms] checked if ${resource.name} exists`,
      {
        labels: {
          component_name: S3Storage.name,
          ...resource.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
          s3_host: this.client.host,
          s3_bucket: this.client.bucket,
        },
      },
    );

    if (opts?.emit !== false)
      this.events?.emit(
        StorageHasEvent.type,
        new StorageHasEvent({
          resource,
          trace,
        }),
      );

    return exists;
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
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<Database | Snapshot | Branch> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    if (!this.bindings.has(resource.identifier)) {
      const contents = await this.client.getObject(resource, { trace }).catch((err) => {
        if (err instanceof ObjectNotFoundError) throw new ResourceNotFoundError(resource);
        throw err;
      });

      const binding = await this.driver.bind(resource, contents, { trace });

      this.bindings.set(resource.identifier, binding);
    }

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
      `[${S3Storage.name}] [${operation.duration.toFixed(2)}ms] retrieved ${resource.name}`,
      {
        labels: {
          component_name: S3Storage.name,
          ...resource.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
          s3_host: this.client.host,
          s3_bucket: this.client.bucket,
        },
      },
    );

    this.events?.emit(
      StorageGetEvent.type,
      new StorageGetEvent({
        resource,
        trace,
      }),
    );

    return res;
  }

  public async getSize(
    resource: ResourceDescriptor,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<number> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const size = this.bindings.has(resource.identifier)
      ? await this.bindings.get(resource.identifier)!.getSize({ trace })
      : await this.client
          .headObject(resource, { trace })
          .then((head) => Number(head['content-length']));

    this.logger?.info(
      `[${S3Storage.name}] [${operation.duration.toFixed(2)}ms] retrieved size of ${resource.name}`,
      {
        labels: {
          component_name: S3Storage.name,
          ...resource.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
          s3_host: this.client.host,
          s3_bucket: this.client.bucket,
        },
      },
    );

    if (opts?.emit !== false)
      this.events?.emit(
        ResourceGetSizeEvent.type,
        new ResourceGetSizeEvent({
          resource,
          trace,
        }),
      );

    return size;
  }

  public async getHash(
    resource: ResourceDescriptor,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<string> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const hash = this.bindings.has(resource.identifier)
      ? await this.bindings.get(resource.identifier)!.getHash({ trace })
      : await this.client
          .headObject(resource, { trace })
          .then((head) => head.etag.replace(/"/g, ''));

    this.logger?.info(
      `[${S3Storage.name}] [${operation.duration.toFixed(2)}ms] retrieved hash of ${resource.name}`,
      {
        labels: {
          component_name: S3Storage.name,
          ...resource.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
          s3_host: this.client.host,
          s3_bucket: this.client.bucket,
        },
      },
    );

    if (opts?.emit !== false)
      this.events?.emit(
        ResourceGetHashEvent.type,
        new ResourceGetHashEvent({ resource, trace }),
      );

    return hash;
  }

  public async getContents(
    resource: ResourceDescriptor,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<Uint8Array> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const contents = this.bindings.has(resource.identifier)
      ? await this.bindings.get(resource.identifier)!.getContents({ trace })
      : await this.client.getObject(resource, { trace });

    this.logger?.info(
      `[${S3Storage.name}] [${operation.duration.toFixed(2)}ms] retrieved contents of ${resource.name}`,
      {
        labels: {
          component_name: S3Storage.name,
          ...resource.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
          s3_host: this.client.host,
          s3_bucket: this.client.bucket,
        },
      },
    );

    if (opts?.emit !== false)
      this.events?.emit(
        ResourceGetContentsEvent.type,
        new ResourceGetContentsEvent({ resource, trace }),
      );

    return contents;
  }

  public async setContents(
    resource: ResourceDescriptor,
    contents: Uint8Array,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const binding = this.bindings.get(resource.identifier);

    if (binding) {
      await binding.setContents(contents, { trace });
      await this.upload(resource, { trace });
    } else {
      await this.client.putObject(resource, contents, { trace });
    }

    this.logger?.info(
      `[${S3Storage.name}] [${operation.duration.toFixed(2)}ms] set contents of ${resource.name}`,
      {
        labels: {
          component_name: S3Storage.name,
          ...resource.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
          s3_host: this.client.host,
          s3_bucket: this.client.bucket,
        },
      },
    );

    if (opts?.emit !== false)
      this.events?.emit(
        ResourceSetContentsEvent.type,
        new ResourceSetContentsEvent({ resource, trace }),
      );
  }

  public async query<T extends Array<Row>>(
    resource: ResourceDescriptor,
    query: Query,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<StatementResult<T>> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    // If no Binding is currently open for the Resource, open one.
    if (!this.bindings.has(resource.identifier))
      await this.get(resource as DatabaseDescriptor, { trace });

    const binding = this.bindings.get(resource.identifier)!;

    const res = await binding.query(query, { trace });

    // If the query modified the Resource, increment its modification state.
    if (isWrite(query.statements)) {
      if (this.modifications.has(resource.identifier)) {
        const modifications = this.modifications.get(resource.identifier)!
          .modifications++;

        // If the threshold of unsynchronized modifications is reached,
        // synchronize the Binding.
        if (modifications >= this.maxUnsyncedModifications)
          this.upload(resource, { trace }).catch((err) => {
            const error = err instanceof Error ? err : new Error(String(err));

            this.logger?.error(
              `[${S3Storage.name}] [${operation.duration.toFixed(2)}ms] error during synchronization of ${resource.name}`,
              {
                labels: {
                  component_name: S3Storage.name,
                  ...resource.labels,
                },
                metadata: {
                  trace_id: trace,
                  ...operation.labels,
                  s3_host: this.client.host,
                  s3_bucket: this.client.bucket,
                },
              },
            );

            this.onError?.(
              new ErrorEvent({
                trace,
                error,
              }),
            );
          });
      } else {
        this.modifications.set(resource.identifier, {
          modifications: 1,
          firstModification: Date.now(),
        });
      }
    }

    this.logger?.info(
      `[${S3Storage.name}] [${operation.duration.toFixed(2)}ms] queried ${resource.name}`,
      {
        labels: {
          component_name: S3Storage.name,
          ...resource.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
          s3_host: this.client.host,
          s3_bucket: this.client.bucket,
        },
      },
    );

    if (opts?.emit !== false)
      this.events?.emit(
        ResourceQueryEvent.type,
        new ResourceQueryEvent({ resource, query, trace }),
      );

    return res as StatementResult<T>;
  }

  public async free(
    resource: ResourceDescriptor,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const binding = this.bindings.get(resource.identifier);
    if (!binding) return;

    await binding.close({ trace });

    this.bindings.delete(resource.identifier);
    this.modifications.delete(resource.identifier);

    this.logger?.info(
      `[${S3Storage.name}] [${operation.duration.toFixed(2)}ms] freed ${resource.name}`,
      {
        labels: {
          component_name: S3Storage.name,
          ...resource.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
          s3_host: this.client.host,
          s3_bucket: this.client.bucket,
        },
      },
    );

    this.events?.emit(
      StorageFreeEvent.type,
      new StorageFreeEvent({
        resource,
        trace,
      }),
    );

    return Promise.resolve();
  }

  public async delete(
    resource: ResourceDescriptor,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    // If the Binding is currently open, close it.
    const binding = this.bindings.get(resource.identifier);
    if (binding) await binding.close({ trace });

    // Delete the Resource from S3.
    await this.client.deleteObject(resource, { trace });

    this.bindings.delete(resource.identifier);
    this.modifications.delete(resource.identifier);

    this.logger?.info(
      `[${S3Storage.name}] [${operation.duration.toFixed(2)}ms] deleted ${resource.name}`,
      {
        labels: {
          component_name: S3Storage.name,
          ...resource.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
          s3_host: this.client.host,
          s3_bucket: this.client.bucket,
        },
      },
    );

    if (opts?.emit !== false)
      this.events?.emit(
        StorageDeleteEvent.type,
        new StorageDeleteEvent({ resource, trace }),
      );
  }

  public async snapshot(
    source: DatabaseDescriptor,
    target: SnapshotDescriptor,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const contents = this.bindings.has(source.identifier)
      ? await this.bindings.get(source.identifier)!.getContents({ trace })
      : await this.client.getObject(source, { trace }).catch((err) => {
          if (err instanceof ObjectNotFoundError) throw new ResourceNotFoundError(source);
          throw err;
        });

    await this.client.putObject(target, contents, { trace });

    this.logger?.info(
      `[${S3Storage.name}] [${operation.duration.toFixed(2)}ms] created ${target.name}`,
      {
        labels: {
          component_name: S3Storage.name,
          ...target.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
          s3_host: this.client.host,
          s3_bucket: this.client.bucket,
        },
      },
    );

    if (opts?.emit !== false)
      this.events?.emit(
        ResourceSnapshotEvent.type,
        new ResourceSnapshotEvent({
          database: source,
          snapshot: target,
          trace,
        }),
      );
  }

  public async restore(
    source: SnapshotDescriptor,
    target: DatabaseDescriptor,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const contents = this.bindings.has(target.identifier)
      ? await this.bindings.get(target.identifier)!.getContents({ trace })
      : await this.client.getObject(source, { trace }).catch((err) => {
          if (err instanceof ObjectNotFoundError) throw new ResourceNotFoundError(source);
          throw err;
        });

    const binding = this.bindings.get(target.identifier);

    // If a `Binding` instance for the target Resource is currently open,
    // update the binary contents through the `Binding` instance. Otherwise,
    // upload them directly to S3.
    if (binding) {
      await binding.setContents(contents, { trace });
      await this.upload(target, { trace });
    } else {
      await this.client.putObject(target, contents, { trace });
    }

    this.logger?.info(
      `[${S3Storage.name}] [${operation.duration.toFixed(2)}ms] restored ${target.name}`,
      {
        labels: {
          component_name: S3Storage.name,
          ...target.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
          s3_host: this.client.host,
          s3_bucket: this.client.bucket,
        },
      },
    );

    if (opts?.emit !== false)
      this.events?.emit(
        ResourceRestoreEvent.type,
        new ResourceRestoreEvent({
          database: target,
          snapshot: source,
          trace,
        }),
      );
  }

  public async branch(
    source: DatabaseDescriptor,
    target: BranchDescriptor,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const contents = this.bindings.has(source.identifier)
      ? await this.bindings.get(source.identifier)!.getContents({ trace })
      : await this.client.getObject(source, { trace }).catch((err) => {
          if (err instanceof ObjectNotFoundError) throw new ResourceNotFoundError(source);
          throw err;
        });

    await this.client.putObject(target, contents, { trace });

    this.logger?.info(
      `[${S3Storage.name}] [${operation.duration.toFixed(2)}ms] created ${target.name}`,
      {
        labels: {
          component_name: S3Storage.name,
          ...target.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
          s3_host: this.client.host,
          s3_bucket: this.client.bucket,
        },
      },
    );

    if (opts?.emit !== false)
      this.events?.emit(
        ResourceBranchEvent.type,
        new ResourceBranchEvent({ database: source, branch: target, trace }),
      );
  }

  public async merge(
    source: BranchDescriptor,
    target: DatabaseDescriptor,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const contents = this.bindings.has(source.identifier)
      ? await this.bindings.get(source.identifier)!.getContents({ trace })
      : await this.client.getObject(source, { trace }).catch((err) => {
          if (err instanceof ObjectNotFoundError) throw new ResourceNotFoundError(source);
          throw err;
        });

    const binding = this.bindings.get(target.identifier);

    // If a `Binding` instance for the target Resource is currently open,
    // update the binary contents through the `Binding` instance. Otherwise,
    // upload them directly to S3.
    if (binding) {
      await binding.setContents(contents, { trace });
      await this.upload(target, { trace });
    } else {
      await this.client.putObject(target, contents, { trace });
    }

    this.logger?.info(
      `[${S3Storage.name}] [${operation.duration.toFixed(2)}ms] merged ${target.name}`,
      {
        labels: {
          component_name: S3Storage.name,
          ...target.labels,
        },
        metadata: {
          trace_id: trace,
          ...operation.labels,
          s3_host: this.client.host,
          s3_bucket: this.client.bucket,
        },
      },
    );

    if (opts?.emit !== false)
      this.events?.emit(
        ResourceMergeEvent.type,
        new ResourceMergeEvent({ database: target, branch: source, trace }),
      );
  }
}
