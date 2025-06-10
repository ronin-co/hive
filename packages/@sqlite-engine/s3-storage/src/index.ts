import { ObjectNotFoundError, S3Client, type S3ClientConfig } from '@/lib/client';
import {
  type Driver,
  ErrorEvent,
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
  isWrite,
} from '@sqlite-engine/sdk';
import { formatDuration } from '@sqlite-engine/sdk/format';
import { ByteStream, binaryToByteStream, splitStream } from '@sqlite-engine/streams';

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
   * Storage implementation to use for caching Resource contents.
   *
   * @example
   * ```ts
   * // Cache databases in-memory.
   * new S3Storage({
   *   driver: new BunDriver(),
   *   s3: { ... },
   *   cache: ({ logger, driver }) => new MemoryStorage({
   *     logger,
   *     driver,
   *   }),
   * });
   * ```
   *
   * @example
   * ```ts
   * // Cache databases on disk.
   * const storage = new S3Storage({
   *   driver: new BunDriver(),
   *   s3: { ... },
   *   cache: ({ logger, driver }) => new DiskStorage({
   *     logger,
   *     driver,
   *     dir: '.state',
   *   }),
   * });
   * ```
   */
  cache:
    | Storage
    | ((props: {
        logger: Logger | null;
        driver: Driver;
      }) => Storage);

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
   * Storage implementation to use for caching Resource contents.
   */
  private readonly cache: Storage;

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
   * Map keeping track of modifications for all open Bindings.
   */
  public readonly modifications: Map<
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

    this.cache =
      typeof config.cache === 'function'
        ? config.cache({ logger: this.logger, driver: this.driver })
        : config.cache;

    this.client = new S3Client({
      logger: this.logger,
      ...config.s3,
    });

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
  public async synchronize(opts?: {
    resource?: Selector | null | undefined;
    force?: boolean | null | undefined;
    trace?: Trace | null | undefined;
  }): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    if (opts?.resource) {
      const selector = opts.resource;

      if (!opts?.force) {
        // If the Resource does not have any pending modifications, skip the upload.
        const state = this.modifications.get(selector.key);
        if (!state) return;

        // Check if the maximum number of modifications has been reached.
        const modificationsExceeded =
          state.modifications >= this.maxUnsyncedModifications;

        // Check if the maximum duration since the first modification has been exceeded.
        const durationExceeded =
          state.firstModification &&
          Date.now() - state.firstModification >= this.maxUnsyncedDuration;

        if (!(modificationsExceeded || durationExceeded)) return;
      }

      const contents = await this.cache.getContents(selector).catch((err) => {
        if (err instanceof ResourceNotFoundError) return null;

        throw err;
      });

      // If the Resource is not replicated locally, return early.
      if (!contents) {
        this.modifications.delete(selector.key);

        this.logger?.debug(
          `[${S3Storage.name}] [${formatDuration(operation.duration)}] resource \`${selector.name}\` is not replicated locally, skipping synchronization`,
          {
            labels: {
              component_name: S3Storage.name,
              resource_key: selector.key,
            },
            metadata: {
              trace_id: trace,
              s3_host: this.client.host,
              s3_bucket: this.client.bucket,
            },
          },
        );

        return;
      }

      const key = `${selector.path}/db.sqlite`;

      await this.client.putObject({ key }, contents, { trace });

      // Reset the modification state for the Resource.
      this.modifications.delete(selector.key);

      this.logger?.info(
        `[${S3Storage.name}] [${formatDuration(operation.duration)}] persisted contents of ${selector.name}`,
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
          this.synchronize({ resource: selector, force: opts?.force, trace }).catch(
            (err) => {
              const error = err instanceof Error ? err : new Error(String(err));

              this.logger?.error(
                `[${S3Storage.name}] [${formatDuration(operation.duration)}] error during synchronization of ${selector.name}: ${error.message}`,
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
            },
          ),
        ),
      );

      if (resources.length > 0) {
        this.logger?.info(
          `[${S3Storage.name}] [${formatDuration(operation.duration)}] synchronized ${resources.length} resources`,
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
          `[${S3Storage.name}] [${formatDuration(operation.duration)}] no resources to synchronize`,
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

    // Start the internal cache.
    await this.cache.start({ trace });

    // Validate the configured S3 bucket is accessible.
    await this.client.headBucket({ trace }).catch((err) => {
      const error = err instanceof Error ? err : new Error(String(err));

      throw error;
    });

    this.logger?.info(
      `[${S3Storage.name}] [${formatDuration(operation.duration)}] started ${S3Storage.name} instance`,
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

    // Synchronize all Resources that have unsynchronized modifications.
    await Promise.all(
      Array.from(this.modifications.keys()).map((key) => {
        const selector = Selector.fromKey(key);

        return this.synchronize({ resource: selector, force: true, trace }).then(() =>
          this.free(selector, { trace }),
        );
      }),
    );

    // Stop the internal DiskStorage instance.
    await this.cache.stop({ trace });

    this.logger?.info(
      `[${S3Storage.name}] [${formatDuration(operation.duration)}] stopped ${S3Storage.name} instance`,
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
    selector: Selector | Resource,
    contents: ByteStream | Uint8Array | Selector | Resource,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<Resource> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const resource = selector instanceof Resource ? selector.selector : selector;

    // If the Resource has a parent, check if the parent exists.
    if (resource.parent && !(await this.has(resource.parent, { trace, emit: false })))
      throw new ResourceNotFoundError(resource.parent);

    // Check if the Resource already exists.
    if (await this.has(resource, { trace, emit: false }))
      throw new ResourceExistsError(resource);

    switch (true) {
      case contents instanceof ByteStream: {
        // Split the ByteStream into two.
        const [cacheStream, s3Stream] = splitStream(contents);

        // Create the Resource in the local cache and in S3.
        await Promise.all([
          this.cache.create(resource, cacheStream, { trace }),
          this.client.putObject({ key: `${resource.path}/db.sqlite` }, s3Stream, {
            trace,
          }),
        ]);

        break;
      }

      case contents instanceof Uint8Array: {
        const stream = binaryToByteStream(contents);

        // Split the ByteStream into two.
        const [cacheStream, s3Stream] = splitStream(stream);

        // Create the Resource in the local cache and in S3.
        await Promise.all([
          this.cache.create(resource, cacheStream, { trace }),
          this.client.putObject({ key: `${resource.path}/db.sqlite` }, s3Stream, {
            trace,
          }),
        ]);

        break;
      }

      case contents instanceof Selector: {
        // If the source Resource is replicated locally, use the local state,
        // which might be more up to date.
        if (await this.cache.has(contents, { trace })) {
          const stream = await this.cache.getContents(contents, { trace });

          const [cacheStream, s3Stream] = splitStream(stream);

          // Create the Resource in the local cache and in S3.
          await Promise.all([
            this.cache.create(resource, cacheStream, { trace }),
            this.client.putObject({ key: `${resource.path}/db.sqlite` }, s3Stream, {
              trace,
            }),
          ]);
        } else {
          // Clone the source Resource onto the target Resource in S3.
          await this.client
            .copyObject(
              { key: `${contents.path}/db.sqlite` },
              { key: `${resource.path}/db.sqlite` },
              { trace },
            )
            .catch((err) => {
              if (err instanceof ObjectNotFoundError)
                throw new ResourceNotFoundError(contents);

              throw err;
            });

          // Replicate the created Resource locally.
          await this.get(resource, { trace, emit: false });
        }

        break;
      }

      case contents instanceof Resource: {
        // If the source Resource is replicated locally, use the local state,
        // which might be more up to date.
        if (await this.cache.has(contents.selector, { trace })) {
          const stream = await this.cache.getContents(contents.selector, { trace });

          const [cacheStream, s3Stream] = splitStream(stream);

          // Create the Resource in the local cache and in S3.
          await Promise.all([
            this.cache.create(resource, cacheStream, { trace }),
            this.client.putObject({ key: `${resource.path}/db.sqlite` }, s3Stream, {
              trace,
            }),
          ]);
        } else {
          // Clone the source Resource onto the target Resource in S3.
          await this.client
            .copyObject(
              { key: `${contents.selector.path}/db.sqlite` },
              { key: `${resource.path}/db.sqlite` },
              { trace },
            )
            .catch((err) => {
              if (err instanceof ObjectNotFoundError)
                throw new ResourceNotFoundError(contents.selector);

              throw err;
            });

          // Replicate the created Resource locally.
          await this.get(resource, { trace, emit: false });
        }

        break;
      }

      default:
        throw new Error(
          'Contents must be provided either as `ByteStream`, `Uint8Array`, `Selector` or `Resource`',
        );
    }

    const res = new Resource({
      selector: resource,
      storage: this,
    });

    this.logger?.info(
      `[${S3Storage.name}] [${formatDuration(operation.duration)}] created ${resource.name}`,
      {
        labels: {
          component_name: S3Storage.name,
          resource_key: resource.key,
        },
        metadata: {
          trace_id: trace,
          s3_host: this.client.host,
          s3_bucket: this.client.bucket,
          s3_object: `${resource.path}/db.sqlite`,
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

  public async list(opts?: {
    parent?: Selector | Resource | null | undefined;
    trace?: Trace | null | undefined;
    emit?: boolean | null | undefined;
  }): Promise<Array<Selector>> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const parent =
      opts?.parent instanceof Resource ? opts?.parent.selector : opts?.parent;

    // If a parent is provided, check if it exists.
    if (parent && !(await this.has(parent, { trace, emit: false })))
      throw new ResourceNotFoundError(parent);

    const resources: Array<Selector> = [];

    await Promise.all(
      RESOURCE_TYPES.map(async ({ path: segment, name: type }) => {
        const prefix = parent ? `${parent.path}/${segment}/` : `${segment}/`;
        const paths = await this.client.listObjects(prefix, '/', { trace });

        await Promise.all(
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

    // Deduplicate Resources by their unique key.
    const unique = Array.from(new Map(resources.map((s) => [s.key, s])).values());

    this.logger?.info(
      `[${S3Storage.name}] [${formatDuration(operation.duration)}] listed ${unique.length} resources`,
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
          parent: parent ?? null,
          results: unique.length,
        }),
      );

    return unique;
  }

  public async has(
    selector: Selector | Resource,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<boolean> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const resource = selector instanceof Resource ? selector.selector : selector;

    // Here, we explicitly skip considering the local cache, since we consider
    // S3 as the source of truth.
    const exists = await this.client
      .headObject(
        {
          key: `${resource.path}/db.sqlite`,
        },
        { trace },
      )
      .then(() => true)
      .catch((err) => {
        if (err instanceof ObjectNotFoundError) return false;
        throw err;
      });

    this.logger?.info(
      `[${S3Storage.name}] [${formatDuration(operation.duration)}] checked if ${resource.name} exists`,
      {
        labels: {
          component_name: S3Storage.name,
          resource_key: resource.key,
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
          resource,
          trace,
        }),
      );

    return exists;
  }

  public async get(
    selector: Selector | Resource,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<Resource> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const resource = selector instanceof Resource ? selector.selector : selector;

    // If the Resource is replicated, check its hash. If it is not replicated,
    // replicate it first.
    if (await this.cache.has(resource, { trace })) {
      const local = await this.cache.getHash(resource, { trace });
      const remote = await this.client
        .headObject({ key: `${resource.path}/db.sqlite` }, { trace })
        .then((head) => head.etag.replace(/"/g, ''))
        .then((hash) => `md5:${hash}`)
        .catch((err) => {
          if (err instanceof ObjectNotFoundError)
            throw new ResourceNotFoundError(resource);

          throw err;
        });

      // If the hashes differ, delete the stale Resource and pull it fresh.
      if (local !== remote) {
        await this.cache.delete(resource, { trace });
        await this.get(resource, { trace, emit: false });
      }
    } else {
      // If the Resource is not replicated, pull it fresh.
      const contents = await this.client
        .getObject({ key: `${resource.path}/db.sqlite` }, { trace })
        .catch((err) => {
          if (err instanceof ObjectNotFoundError)
            throw new ResourceNotFoundError(resource);

          throw err;
        });

      await this.cache.create(resource, contents, { trace });
    }

    const res = new Resource({
      selector: resource,
      storage: this,
    });

    this.logger?.info(
      `[${S3Storage.name}] [${formatDuration(operation.duration)}] retrieved ${resource.name}`,
      {
        labels: {
          component_name: S3Storage.name,
          resource_key: resource.key,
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
        resource,
        trace,
      }),
    );

    return res;
  }

  public async getSize(
    selector: Selector | Resource,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<number> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const resource = selector instanceof Resource ? selector.selector : selector;

    const size = (await this.cache.has(resource, { trace }))
      ? await this.cache.getSize(resource, { trace })
      : await this.client
          .headObject({ key: `${resource.path}/db.sqlite` }, { trace })
          .then((head) => Number(head['content-length']))
          .catch((err) => {
            if (err instanceof ObjectNotFoundError)
              throw new ResourceNotFoundError(resource);

            throw err;
          });

    this.logger?.info(
      `[${S3Storage.name}] [${formatDuration(operation.duration)}] retrieved size of ${resource.name}`,
      {
        labels: {
          component_name: S3Storage.name,
          resource_key: resource.key,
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
          resource,
          trace,
        }),
      );

    return size;
  }

  public async getHash(
    selector: Selector | Resource,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<string> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const resource = selector instanceof Resource ? selector.selector : selector;

    const hash = (await this.cache.has(resource, { trace }))
      ? await this.cache.getHash(resource, { trace })
      : await this.client
          .headObject({ key: `${resource.path}/db.sqlite` }, { trace })
          .then((head) => head.etag.replace(/"/g, ''))
          .then((hash) => `md5:${hash}`)
          .catch((err) => {
            if (err instanceof ObjectNotFoundError)
              throw new ResourceNotFoundError(resource);

            throw err;
          });

    this.logger?.info(
      `[${S3Storage.name}] [${formatDuration(operation.duration)}] retrieved hash of ${resource.name}`,
      {
        labels: {
          component_name: S3Storage.name,
          resource_key: resource.key,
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
        new ResourceGetHashEvent({ resource, trace }),
      );

    return hash;
  }

  public async getContents(
    selector: Selector | Resource,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<ByteStream> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const resource = selector instanceof Resource ? selector.selector : selector;

    const contents = (await this.cache.has(resource, { trace }))
      ? await this.cache.getContents(resource, { trace })
      : await this.client
          .getObject({ key: `${resource.path}/db.sqlite` }, { trace })
          .catch((err) => {
            if (err instanceof ObjectNotFoundError)
              throw new ResourceNotFoundError(resource);

            throw err;
          });

    this.logger?.info(
      `[${S3Storage.name}] [${formatDuration(operation.duration)}] retrieved contents of ${resource.name}`,
      {
        labels: {
          component_name: S3Storage.name,
          resource_key: resource.key,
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
        new ResourceGetContentsEvent({ resource, trace }),
      );

    return contents;
  }

  // biome-ignore lint/complexity/noExcessiveCognitiveComplexity: Negligible.
  public async setContents(
    selector: Selector | Resource,
    contents: ByteStream | Uint8Array | Selector | Resource,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const resource = selector instanceof Resource ? selector.selector : selector;

    // Check if the Resource exists.
    if (!(await this.has(resource, { trace, emit: false })))
      throw new ResourceNotFoundError(resource);

    switch (true) {
      case contents instanceof ByteStream: {
        // Split the ByteStream into two.
        const [cacheStream, s3Stream] = splitStream(contents);

        await Promise.all([
          (await this.cache.has(resource))
            ? this.cache.setContents(resource, cacheStream, { trace })
            : Promise.resolve(),
          this.client.putObject({ key: `${resource.path}/db.sqlite` }, s3Stream, {
            trace,
          }),
        ]);

        break;
      }

      case contents instanceof Uint8Array: {
        const stream = binaryToByteStream(contents);

        // Split the ByteStream into two.
        const [cacheStream, s3Stream] = splitStream(stream);

        // Create the Resource in the local cache and in S3.
        await Promise.all([
          (await this.cache.has(resource))
            ? this.cache.setContents(resource, cacheStream, { trace })
            : Promise.resolve(),
          this.client.putObject({ key: `${resource.path}/db.sqlite` }, s3Stream, {
            trace,
          }),
        ]);

        break;
      }

      case contents instanceof Selector: {
        // If the source Resource is replicated locally, use the local state,
        // which might be more up to date.
        if (await this.cache.has(contents, { trace })) {
          const stream = await this.cache.getContents(contents, { trace });

          const [cacheStream, s3Stream] = splitStream(stream);

          // Create the Resource in the local cache and in S3.
          await Promise.all([
            (await this.cache.has(resource))
              ? this.cache.setContents(resource, cacheStream, { trace })
              : Promise.resolve(),
            this.client.putObject({ key: `${resource.path}/db.sqlite` }, s3Stream, {
              trace,
            }),
          ]);
        } else {
          // Clone the source Resource onto the target Resource in S3.
          await this.client
            .copyObject(
              { key: `${contents.path}/db.sqlite` },
              { key: `${resource.path}/db.sqlite` },
              { trace },
            )
            .catch((err) => {
              if (err instanceof ObjectNotFoundError)
                throw new ResourceNotFoundError(contents);

              throw err;
            });
        }

        break;
      }

      case contents instanceof Resource: {
        // If the source Resource is replicated locally, use the local state,
        // which might be more up to date.
        if (await this.cache.has(contents.selector, { trace })) {
          const stream = await this.cache.getContents(contents.selector, { trace });

          const [cacheStream, s3Stream] = splitStream(stream);

          // Create the Resource in the local cache and in S3.
          await Promise.all([
            (await this.cache.has(resource))
              ? this.cache.setContents(resource, cacheStream, { trace })
              : Promise.resolve(),
            this.client.putObject({ key: `${resource.path}/db.sqlite` }, s3Stream, {
              trace,
            }),
          ]);
        } else {
          // Clone the source Resource onto the target Resource in S3.
          await this.client
            .copyObject(
              { key: `${contents.selector.path}/db.sqlite` },
              { key: `${resource.path}/db.sqlite` },
              { trace },
            )
            .catch((err) => {
              if (err instanceof ObjectNotFoundError)
                throw new ResourceNotFoundError(contents.selector);

              throw err;
            });
        }

        break;
      }

      default:
        throw new Error(
          'Contents must be provided either as `ByteStream`, `Uint8Array`, `Selector` or `Resource`',
        );
    }

    this.logger?.info(
      `[${S3Storage.name}] [${formatDuration(operation.duration)}] updated contents of ${resource.name}`,
      {
        labels: {
          component_name: S3Storage.name,
          resource_key: resource.key,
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
        new ResourceSetContentsEvent({ resource, trace }),
      );
  }

  public async query<T extends Array<Row>>(
    selector: Selector | Resource,
    query: Query,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<StatementResult<T>> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const resource = selector instanceof Resource ? selector.selector : selector;

    // If the Resource is not replicated locally, replicate it.
    if (!(await this.cache.has(resource, { trace })))
      await this.get(resource, { trace, emit: false });

    // Query the Resource.
    const res = await this.cache.query(resource, query, { trace });

    // If the query modified the Resource, increment its modification state.
    if (isWrite(query.statements)) {
      const modifications = this.modifications.get(resource.key);
      if (modifications) {
        modifications.modifications++;
      } else {
        this.modifications.set(resource.key, {
          modifications: 1,
          firstModification: Date.now(),
        });
      }
    }

    // Invoke the synchronization of the Resource to S3. If not due for
    // synchronization yet, it will be skipped.
    this.synchronize({ resource, trace }).catch((err) => {
      const error = err instanceof Error ? err : new Error(String(err));

      this.logger?.error(
        `[${S3Storage.name}] [${formatDuration(operation.duration)}] error during synchronization of ${resource.name}`,
        {
          labels: {
            component_name: S3Storage.name,
            resource_key: resource.key,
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
      `[${S3Storage.name}] [${formatDuration(operation.duration)}] queried ${resource.name}`,
      {
        labels: {
          component_name: S3Storage.name,
          resource_key: resource.key,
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
        new ResourceQueryEvent({ resource, query, trace }),
      );

    return res as StatementResult<T>;
  }

  public async free(
    selector: Selector | Resource,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const resource = selector instanceof Resource ? selector.selector : selector;

    // If the Resource has any unsynchronized modifications, synchronize it.
    if (this.modifications.has(resource.key))
      await this.synchronize({ resource, force: true, trace });

    // Remove the Resource from the local cache.
    await this.cache.delete(resource, { trace }).catch((err) => {
      if (err instanceof ResourceNotFoundError) return;
      throw err;
    });

    this.modifications.delete(resource.key);

    this.logger?.info(
      `[${S3Storage.name}] [${formatDuration(operation.duration)}] freed ${resource.name}`,
      {
        labels: {
          component_name: S3Storage.name,
          resource_key: resource.key,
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
        resource,
        trace,
      }),
    );

    return Promise.resolve();
  }

  public async delete(
    selector: Selector | Resource,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const resource = selector instanceof Resource ? selector.selector : selector;

    // Check if the Resource exists.
    if (!(await this.has(resource, { trace, emit: false })))
      throw new ResourceNotFoundError(resource);

    // Always delete the Resource from the local cache.
    await this.cache.delete(resource, { trace }).catch((err) => {
      if (err instanceof ResourceNotFoundError) return;
      throw err;
    });

    // Delete the Resource from S3.
    await this.client.deleteObject({ key: `${resource.path}/db.sqlite` }, { trace });

    this.modifications.delete(resource.key);

    this.logger?.info(
      `[${S3Storage.name}] [${formatDuration(operation.duration)}] deleted ${resource.name}`,
      {
        labels: {
          component_name: S3Storage.name,
          resource_key: resource.key,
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
        new StorageDeleteEvent({ resource, trace }),
      );
  }
}
