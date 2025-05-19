import { ObjectNotFoundError, S3Client, type S3ClientConfig } from '@/lib/client';
import {
  type Binding,
  type Driver,
  ErrorEvent,
  type EventEmitter,
  type EventMap,
  type Logger,
  Operation,
  type Query,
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

    this.driver = config.driver;
    this.logger = config.logger ?? null;
    this.events = config.events ?? null;
    this.maxUnsyncedModifications = config.maxUnsyncedModifications ?? 1_000;
    this.maxUnsyncedDuration = config.maxUnsyncedDuration ?? 900_000;
    this.syncInterval = config.syncInterval ?? 5_000;
    this.onError = config.onError ?? null;

    this.client = new S3Client({
      logger: this.logger,
      ...config.s3,
    });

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
   * Internal method to synchronize all Bindings that have unsynchronized
   * modifications.
   *
   * @param opts Options for synchronizing the Bindings.
   * @param opts.resource Whether to synchronize a specific Resource.
   * @param opts.force Whether to force the synchronization of the Resource.
   * @param opts.trace Trace to use for the synchronization operation.
   *
   * @return Promise resolving when all Bindings have been synchronized.
   */
  // biome-ignore lint/complexity/noExcessiveCognitiveComplexity: Negligible.
  private async synchronize(opts?: {
    resource?: Selector | null | undefined;
    force?: boolean | null | undefined;
    trace?: Trace | null | undefined;
  }): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    if (opts?.resource) {
      const trace = opts?.trace ?? crypto.randomUUID();
      const operation = new Operation({ trace });

      const selector = opts.resource;

      // If the Resource does not have any pending modifications, skip the upload.
      const state = this.modifications.get(selector.key);
      if (!state) return;

      const binding = this.bindings.get(selector.key);
      if (!binding) return;

      if (!opts?.force && state.modifications < this.maxUnsyncedModifications)
        // Unless `force` is `true`, skip the upload if the number of modifications
        // is less than the configured maximum number of unsynchronized modifications.
        return;

      if (
        !opts?.force &&
        state.firstModification &&
        state.firstModification + this.maxUnsyncedDuration > Date.now()
      )
        // Unless `force` is `true`, skip the upload if the Resource has not been
        // modified for longer than the configured maximum duration between
        // modifications and the last synchronization.
        return;

      const key = `${selector.path}/db.sqlite`;
      const contents = await binding.getContents({ trace });

      await this.client.putObject({ key }, contents, { trace });

      // Reset the modification state for the Resource.
      this.modifications.delete(selector.key);

      this.logger?.info(
        `[${S3Storage.name}] [${operation.duration.toFixed(2)}ms] persisted contents of ${selector.name}`,
        {
          labels: {
            component_name: S3Storage.name,
            resource_key: selector.key,
          },
          metadata: {
            trace_id: trace,
            s3_host: this.client.host,
            s3_bucket: this.client.bucket,
            s3_object: key,
          },
        },
      );
    } else {
      const resources = new Array<Selector>();

      for (const [key, state] of this.modifications.entries()) {
        // If `force` is `true`, always include the Resource.
        if (opts?.force) {
          resources.push(Selector.fromKey(key));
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

        resources.push(Selector.fromKey(key));
      }

      await Promise.all(
        resources.map((selector) =>
          this.synchronize({ resource: selector, trace }).catch((err) => {
            const error = err instanceof Error ? err : new Error(String(err));

            this.logger?.error(
              `[${S3Storage.name}] [${operation.duration.toFixed(2)}ms] error during synchronization of ${selector.name}: ${error.message}`,
              {
                labels: {
                  component_name: S3Storage.name,
                  resource_key: selector.key,
                },
                metadata: {
                  trace_id: trace,
                  s3_host: this.client.host,
                  s3_bucket: this.client.bucket,
                  s3_object: `${selector.path}/db.sqlite`,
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

      if (resources.length > 0) {
        this.logger?.info(
          `[${S3Storage.name}] [${operation.duration.toFixed(2)}ms] synchronized ${resources.length} resources`,
          {
            labels: {
              component_name: S3Storage.name,
            },
            metadata: {
              trace_id: trace,
              s3_host: this.client.host,
              s3_bucket: this.client.bucket,
            },
          },
        );
      } else {
        this.logger?.debug(
          `[${S3Storage.name}] [${operation.duration.toFixed(2)}ms] no resources to synchronize`,
          {
            labels: {
              component_name: S3Storage.name,
            },
            metadata: {
              trace_id: trace,
              s3_host: this.client.host,
              s3_bucket: this.client.bucket,
            },
          },
        );
      }
    }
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
      `[${S3Storage.name}] [${operation.duration.toFixed(2)}ms] started ${S3Storage.name} instance`,
      {
        labels: {
          component_name: S3Storage.name,
        },
        metadata: {
          trace_id: trace,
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
      Array.from(this.bindings.entries()).map(([key]) =>
        this.free(Selector.fromKey(key), { trace }),
      ),
    );

    this.logger?.info(
      `[${S3Storage.name}] [${operation.duration.toFixed(2)}ms] stopped ${S3Storage.name} instance`,
      {
        labels: {
          component_name: S3Storage.name,
        },
        metadata: {
          trace_id: trace,
          s3_host: this.client.host,
          s3_bucket: this.client.bucket,
        },
      },
    );

    if (opts?.emit !== false)
      this.events?.emit(StorageStopEvent.type, new StorageStopEvent({ trace }));

    return this;
  }

  public async create(
    selector: Selector,
    contents: Uint8Array | Selector,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<Resource> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    // Check if the Resource already exists.
    if (await this.has(selector, { trace, emit: false }))
      throw new ResourceExistsError(selector);

    // If the contents are provided directly, we create a new `Binding` instance
    // from them and then synchronize the contents to S3 in the background.
    // If a reference to another Resource is provided as the source of the
    // contents, we copy the contents of the Resource on S3 and then `get` it
    // to make it available on the local instance.
    if (contents instanceof Uint8Array) {
      // Create a new `Binding` instance with the provided contents.
      const binding = await this.driver.bind(selector, contents, { trace });
      this.bindings.set(selector.key, binding);

      this.modifications.set(selector.key, {
        modifications: 1,
        firstModification: Date.now(),
      });

      // Synchronize the contents of the `Binding` instance to S3.
      await this.synchronize({ resource: selector, force: true, trace });
    } else {
      // Copy the contents of the source Resource on S3 to the target Resource.
      await this.client.copyObject(
        { key: `${contents.path}/db.sqlite` },
        { key: `${selector.path}/db.sqlite` },
        { trace },
      );

      // Load the Resource making it available to query.
      await this.get(selector, { trace, emit: false });
    }

    const res = new Resource({
      selector,
      storage: this,
    });

    this.logger?.info(
      `[${S3Storage.name}] [${operation.duration.toFixed(2)}ms] created ${selector.name}`,
      {
        labels: {
          component_name: S3Storage.name,
          resource_key: selector.key,
        },
        metadata: {
          trace_id: trace,
          s3_host: this.client.host,
          s3_bucket: this.client.bucket,
          s3_object: `${selector.path}/db.sqlite`,
        },
      },
    );

    if (opts?.emit !== false)
      this.events?.emit(
        StorageCreateEvent.type,
        new StorageCreateEvent({
          resource: selector,
          trace,
        }),
      );

    return res;
  }

  public async list(opts?: {
    parent?: Selector | null | undefined;
    trace?: Trace | null | undefined;
    emit?: boolean | null | undefined;
  }): Promise<Array<Selector>> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const parent = opts?.parent ?? null;

    const resources: Array<Selector> = [];

    if (parent) {
      // List all child Resources.
      const segments = [
        { segment: 'databases', type: 'database' as const },
        { segment: 'snapshots', type: 'snapshot' as const },
        { segment: 'branches', type: 'branch' as const },
      ];

      await Promise.all(
        segments.map(async ({ segment, type }) => {
          const prefix = `${parent.path}/${segment}/`;
          const paths = await this.client.listObjects(prefix, '/', { trace });

          await Promise.all(
            // biome-ignore lint/complexity/noExcessiveCognitiveComplexity: Negligible.
            paths.map(async (path) => {
              const parts = (path.endsWith('/') ? path.slice(0, -1) : path).split('/');
              if (parts.length === 0) return;

              const id = parts.at(-1) ? decodeURIComponent(parts.at(-1)!) : null;
              if (!id) return;

              const exists = await this.client
                .headObject({ key: `${prefix}${id}/db.sqlite` }, { trace })
                .then(() => true)
                .catch((err) => {
                  if (err instanceof ObjectNotFoundError) return false;
                  throw err;
                });

              if (!exists) return;

              resources.push(new Selector({ type, id, parent }));
            }),
          );
        }),
      );
    } else {
      // List all top-level databases.
      const prefix = 'databases/';

      const paths = await this.client.listObjects(prefix, '/', { trace });

      await Promise.all(
        paths.map(async (path) => {
          // Remove trailing slashes and split the path into parts.
          const parts = (path.endsWith('/') ? path.slice(0, -1) : path).split('/');
          if (parts.length !== 2) return;

          // Extract the Resource ID from the path.
          const id = parts[1] ? decodeURIComponent(parts[1]!) : null;
          if (!id) return;

          // Check if a `db.sqlite` file exists for the Resource.
          const exists = await this.client
            .headObject({ key: `databases/${parts[1]}/db.sqlite` }, { trace })
            .then(() => true)
            .catch((err) => {
              if (err instanceof ObjectNotFoundError) return false;
              throw err;
            });

          if (!exists) return;

          resources.push(
            new Selector({
              type: 'database',
              id,
            }),
          );
        }),
      );
    }

    // Deduplicate Resources by their unique key.
    const unique = Array.from(new Map(resources.map((s) => [s.key, s])).values());

    this.logger?.info(
      `[${S3Storage.name}] [${operation.duration.toFixed(2)}ms] listed ${unique.length} resources`,
      {
        labels: {
          component_name: S3Storage.name,
        },
        metadata: {
          trace_id: trace,
          s3_host: this.client.host,
          s3_bucket: this.client.bucket,
        },
      },
    );

    if (opts?.emit !== false)
      this.events?.emit(
        StorageListEvent.type,
        new StorageListEvent({
          trace,
          parent: opts?.parent ?? null,
          results: unique.length,
        }),
      );

    return unique;
  }

  public async has(
    selector: Selector,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<boolean> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    // Check if a Binding is currently open for the Resource.
    if (this.bindings.has(selector.key)) return true;

    // Check if the Resource exists in the S3 bucket.
    const exists = await this.client
      .headObject(
        {
          key: `${selector.path}/db.sqlite`,
        },
        { trace },
      )
      .then(() => true)
      .catch((err) => {
        if (err instanceof ObjectNotFoundError) return false;
        throw err;
      });

    this.logger?.info(
      `[${S3Storage.name}] [${operation.duration.toFixed(2)}ms] checked if ${selector.name} exists`,
      {
        labels: {
          component_name: S3Storage.name,
          resource_key: selector.key,
        },
        metadata: {
          trace_id: trace,
          s3_host: this.client.host,
        },
      },
    );

    if (opts?.emit !== false)
      this.events?.emit(
        StorageHasEvent.type,
        new StorageHasEvent({
          resource: selector,
          trace,
        }),
      );

    return exists;
  }

  public async get(
    selector: Selector,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<Resource> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    if (!this.bindings.has(selector.key)) {
      const contents = await this.client
        .getObject({ key: `${selector.path}/db.sqlite` }, { trace })
        .catch((err) => {
          if (err instanceof ObjectNotFoundError)
            throw new ResourceNotFoundError(selector);
          throw err;
        });

      const binding = await this.driver.bind(selector, contents, { trace });

      this.bindings.set(selector.key, binding);
    }

    const res = new Resource({
      selector,
      storage: this,
    });

    this.logger?.info(
      `[${S3Storage.name}] [${operation.duration.toFixed(2)}ms] retrieved ${selector.name}`,
      {
        labels: {
          component_name: S3Storage.name,
          resource_key: selector.key,
        },
        metadata: {
          trace_id: trace,
          s3_host: this.client.host,
        },
      },
    );

    this.events?.emit(
      StorageGetEvent.type,
      new StorageGetEvent({
        resource: selector,
        trace,
      }),
    );

    return res;
  }

  public async getSize(
    selector: Selector,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<number> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const size = this.bindings.has(selector.key)
      ? await this.bindings.get(selector.key)!.getSize({ trace })
      : await this.client
          .headObject({ key: `${selector.path}/db.sqlite` }, { trace })
          .then((head) => Number(head['content-length']));

    this.logger?.info(
      `[${S3Storage.name}] [${operation.duration.toFixed(2)}ms] retrieved size of ${selector.name}`,
      {
        labels: {
          component_name: S3Storage.name,
          resource_key: selector.key,
        },
        metadata: {
          trace_id: trace,
          s3_host: this.client.host,
        },
      },
    );

    if (opts?.emit !== false)
      this.events?.emit(
        ResourceGetSizeEvent.type,
        new ResourceGetSizeEvent({
          resource: selector,
          trace,
        }),
      );

    return size;
  }

  public async getHash(
    selector: Selector,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<string> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const hash = this.bindings.has(selector.key)
      ? await this.bindings.get(selector.key)!.getHash({ trace })
      : await this.client
          .headObject({ key: `${selector.path}/db.sqlite` }, { trace })
          .then((head) => head.etag.replace(/"/g, ''));

    this.logger?.info(
      `[${S3Storage.name}] [${operation.duration.toFixed(2)}ms] retrieved hash of ${selector.name}`,
      {
        labels: {
          component_name: S3Storage.name,
          resource_key: selector.key,
        },
        metadata: {
          trace_id: trace,
          s3_host: this.client.host,
        },
      },
    );

    if (opts?.emit !== false)
      this.events?.emit(
        ResourceGetHashEvent.type,
        new ResourceGetHashEvent({ resource: selector, trace }),
      );

    return hash;
  }

  public async getContents(
    selector: Selector,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<Uint8Array> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const contents = this.bindings.has(selector.key)
      ? await this.bindings.get(selector.key)!.getContents({ trace })
      : await this.client.getObject({ key: `${selector.path}/db.sqlite` }, { trace });

    this.logger?.info(
      `[${S3Storage.name}] [${operation.duration.toFixed(2)}ms] retrieved contents of ${selector.name}`,
      {
        labels: {
          component_name: S3Storage.name,
          resource_key: selector.key,
        },
        metadata: {
          trace_id: trace,
          s3_host: this.client.host,
        },
      },
    );

    if (opts?.emit !== false)
      this.events?.emit(
        ResourceGetContentsEvent.type,
        new ResourceGetContentsEvent({ resource: selector, trace }),
      );

    return contents;
  }

  public async setContents(
    selector: Selector,
    contents: Uint8Array | Selector,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    // If a Binding is currently open for the Resource, retrieve it.
    const binding = this.bindings.get(selector.key);

    // If the contents are provided directly, we update the contents of the
    // Binding if it is currently open. Otherwise, we upload the contents to S3.
    // If a reference to another Resource is provided as the source of the
    // contents, we replace the contents of the target Resource with the
    // contents of the source Resource on S3. If a Binding is currently open
    // for the target Resource, we close it and then re-retrieve it with the
    // updated contents.
    if (contents instanceof Uint8Array) {
      // If a Binding is currently open for the Resource, update its contents
      // and synchronize them with S3.
      if (binding) {
        await binding.setContents(contents, { trace });
        await this.synchronize({ resource: selector, force: true, trace });
      } else {
        // Otherwise, upload the contents to S3 directly.
        await this.client.putObject({ key: `${selector.path}/db.sqlite` }, contents, {
          trace,
        });
      }
    } else {
      // Copy the contents of the source Resource on S3 to the target Resource.
      await this.client.copyObject(
        { key: `${contents.path}/db.sqlite` },
        { key: `${selector.path}/db.sqlite` },
        { trace },
      );

      // If a Binding is currently open for the target Resource, close it and
      // then re-retrieve it with the updated contents.
      if (binding) {
        await this.free(selector, { trace });
        await this.get(selector, { trace, emit: false });
      }
    }

    // If the contents are provided directly, we create a new `Binding` instance
    // from them and then synchronize the contents to S3 in the background.
    // If a reference to another Resource is provided as the source of the
    // contents, we copy the contents of the Resource on S3 and then `get` it
    // to make it available on the local instance.
    if (contents instanceof Uint8Array) {
      // Create a new `Binding` instance with the provided contents.
      const binding = await this.driver.bind(selector, contents, { trace });
      this.bindings.set(selector.key, binding);

      // Synchronize the contents of the `Binding` instance to S3.
      await this.synchronize({ resource: selector, force: true, trace });
    } else {
      // Copy the contents of the source Resource on S3 to the target Resource.
      await this.client.copyObject(
        { key: `${contents.path}/db.sqlite` },
        { key: `${selector.path}/db.sqlite` },
        { trace },
      );

      // `get` the contents of the target Resource to make it available on the
      // local instance.
      await this.get(selector, { trace, emit: false });
    }

    this.logger?.info(
      `[${S3Storage.name}] [${operation.duration.toFixed(2)}ms] updated contents of ${selector.name}`,
      {
        labels: {
          component_name: S3Storage.name,
          resource_key: selector.key,
        },
        metadata: {
          trace_id: trace,
          s3_host: this.client.host,
        },
      },
    );

    if (opts?.emit !== false)
      this.events?.emit(
        ResourceSetContentsEvent.type,
        new ResourceSetContentsEvent({ resource: selector, trace }),
      );
  }

  public async query<T extends Array<Row>>(
    selector: Selector,
    query: Query,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<StatementResult<T>> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    // If no Binding is currently open for the Resource, open one.
    if (!this.bindings.has(selector.key)) await this.get(selector, { trace });

    const binding = this.bindings.get(selector.key)!;

    const res = await binding.query(query, { trace });

    // If the query modified the Resource, increment its modification state.
    if (isWrite(query.statements)) {
      const modifications = this.modifications.get(selector.key);
      if (modifications) {
        modifications.modifications++;
      } else {
        this.modifications.set(selector.key, {
          modifications: 1,
          firstModification: Date.now(),
        });
      }
    }

    // Trigger synchronization of the Resource to S3. Synchronization will
    // automatically be skipped if the Resource has not been modified since
    // the last synchronization.
    this.synchronize({ resource: selector, trace }).catch((err) => {
      const error = err instanceof Error ? err : new Error(String(err));

      this.logger?.error(
        `[${S3Storage.name}] [${operation.duration.toFixed(2)}ms] error during synchronization of ${selector.name}`,
        {
          labels: {
            component_name: S3Storage.name,
            resource_key: selector.key,
          },
          metadata: {
            trace_id: trace,
            s3_host: this.client.host,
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

    this.logger?.info(
      `[${S3Storage.name}] [${operation.duration.toFixed(2)}ms] queried ${selector.name}`,
      {
        labels: {
          component_name: S3Storage.name,
          resource_key: selector.key,
        },
        metadata: {
          trace_id: trace,
          s3_host: this.client.host,
        },
      },
    );

    if (opts?.emit !== false)
      this.events?.emit(
        ResourceQueryEvent.type,
        new ResourceQueryEvent({ resource: selector, query, trace }),
      );

    return res as StatementResult<T>;
  }

  public async free(
    selector: Selector,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const binding = this.bindings.get(selector.key);
    if (!binding) return;

    await binding.close({ trace });

    this.bindings.delete(selector.key);
    this.modifications.delete(selector.key);

    this.logger?.info(
      `[${S3Storage.name}] [${operation.duration.toFixed(2)}ms] freed ${selector.name}`,
      {
        labels: {
          component_name: S3Storage.name,
          resource_key: selector.key,
        },
        metadata: {
          trace_id: trace,
          s3_host: this.client.host,
        },
      },
    );

    this.events?.emit(
      StorageFreeEvent.type,
      new StorageFreeEvent({
        resource: selector,
        trace,
      }),
    );

    return Promise.resolve();
  }

  public async delete(
    selector: Selector,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    // If the Binding is currently open, close it.
    const binding = this.bindings.get(selector.key);
    if (binding) await binding.close({ trace });

    // Delete the Resource from S3.
    await this.client.deleteObject({ key: `${selector.path}/db.sqlite` }, { trace });

    this.bindings.delete(selector.key);
    this.modifications.delete(selector.key);

    this.logger?.info(
      `[${S3Storage.name}] [${operation.duration.toFixed(2)}ms] deleted ${selector.name}`,
      {
        labels: {
          component_name: S3Storage.name,
          resource_key: selector.key,
        },
        metadata: {
          trace_id: trace,
          s3_host: this.client.host,
        },
      },
    );

    if (opts?.emit !== false)
      this.events?.emit(
        StorageDeleteEvent.type,
        new StorageDeleteEvent({ resource: selector, trace }),
      );
  }
}
