import {
  Database,
  type DatabaseMetadata,
  type Driver,
  ErrorEvent,
  type EventEmitter,
  type EventMap,
  type InstanceFor,
  isWrite,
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
import { formatDuration } from '@sqlite-engine/sdk/format';
import {
  ByteStream,
  binaryToByteStream,
  byteStreamToBinary,
  splitStream,
} from '@sqlite-engine/streams';
import { ObjectNotFoundError, S3Client, type S3ClientConfig } from '@/lib/client';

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
  cache: Storage | ((props: { logger: Logger | null; driver: Driver }) => Storage);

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

      // If the Resource is a Database, Snapshot, or Branch, synchronize
      // the contents.
      if (selector.type !== 'namespace') {
        const contents = await this.cache
          .getContents(selector as Selector<'database' | 'snapshot' | 'branch'>)
          .catch((err) => {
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

        await this.client.putObject({ key: `${selector.path}/db.sqlite` }, contents, {
          trace,
        });
      }

      const metadata = await this.cache.getMetadata(selector).catch((err) => {
        if (err instanceof ResourceNotFoundError) return null;
        throw err;
      });

      // If the Resource has metadata, synchronize it.
      if (metadata)
        await this.client.putObject(
          { key: `${selector.path}/metadata.json` },
          binaryToByteStream(new TextEncoder().encode(JSON.stringify(metadata))),
          {
            trace,
          },
        );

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
            s3_object: `${selector.path}/db.sqlite`,
          },
        },
      );
    } else {
      const resources: Array<Selector> = [];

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

      this.logger?.info(
        `[${S3Storage.name}] [${formatDuration(operation.duration)}] ${resources.length > 0 ? `synchronized ${resources.length} resources` : 'no resources to synchronize'}`,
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

    const promises: Array<Promise<void>> = [];

    for (const key of this.modifications.keys()) {
      const selector = Selector.fromKey(key);

      if (selector.type !== 'namespace') {
        promises.push(
          this.synchronize({
            resource: selector as Selector<'database' | 'snapshot' | 'branch'>,
            force: true,
            trace,
          }).then(() =>
            this.free(selector as Selector<'database' | 'snapshot' | 'branch'>, {
              trace,
            }),
          ),
        );
      }
    }

    await Promise.all(promises);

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

  public async create<const S extends Selector>(
    selector: S,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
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
    const operation = new Operation({ trace });

    // If the Resource has a parent, check if the parent exists.
    if (selector.parent && !(await this.has(selector.parent, { trace, emit: false })))
      throw new ResourceNotFoundError(selector.parent);

    // Check if the Resource already exists.
    if (await this.has(selector, { trace, emit: false }))
      throw new ResourceExistsError(selector);

    // If the Resource is a Database, Snapshot, or Branch, create the contents.
    if (selector.type !== 'namespace') {
      const contents =
        (
          opts as {
            contents?:
              | ByteStream
              | Uint8Array
              | Selector<'database' | 'branch' | 'snapshot'>
              | null
              | undefined;
          }
        )?.contents ?? null;

      const metadata =
        (
          opts as {
            metadata?: Omit<DatabaseMetadata, 'size'> | null | undefined;
          }
        )?.metadata ?? null;

      switch (true) {
        case contents instanceof ByteStream: {
          // Split the ByteStream into two.
          const [cacheStream, s3Stream] = splitStream(contents);

          // Create the Resource in the local cache and in S3.
          await Promise.all([
            this.cache.create(selector, {
              trace,
              contents: cacheStream,
              metadata,
            }),

            this.client.putObject({ key: `${selector.path}/db.sqlite` }, s3Stream, {
              trace,
            }),

            this.client.putObject(
              { key: `${selector.path}/metadata.json` },
              binaryToByteStream(new TextEncoder().encode(JSON.stringify(metadata))),
              { trace },
            ),
          ]);

          break;
        }

        case contents instanceof Uint8Array: {
          const stream = binaryToByteStream(contents);

          // Split the ByteStream into two.
          const [cacheStream, s3Stream] = splitStream(stream);

          // Create the Resource in the local cache and in S3.
          await Promise.all([
            this.cache.create(selector, {
              trace,
              contents: cacheStream,
              metadata,
            }),

            this.client.putObject({ key: `${selector.path}/db.sqlite` }, s3Stream, {
              trace,
            }),

            this.client.putObject(
              { key: `${selector.path}/metadata.json` },
              binaryToByteStream(new TextEncoder().encode(JSON.stringify(metadata))),
              { trace },
            ),
          ]);

          break;
        }

        case contents instanceof Selector: {
          // If the source Resource is replicated locally, use the local state,
          // which might be more up to date.
          if (await this.cache.has(contents, { trace })) {
            const stream = await this.cache.getContents(contents, { trace });

            const [cacheStream, s3Stream] = splitStream(stream);

            const meta = metadata ?? (await this.cache.getMetadata(contents, { trace }));

            // Create the Resource in the local cache and in S3.
            await Promise.all([
              this.cache.create(selector, {
                trace,
                contents: cacheStream,
                metadata: meta,
              }),

              this.client.putObject({ key: `${selector.path}/db.sqlite` }, s3Stream, {
                trace,
              }),

              this.client.putObject(
                { key: `${selector.path}/metadata.json` },
                binaryToByteStream(new TextEncoder().encode(JSON.stringify(meta))),
                {
                  trace,
                },
              ),
            ]);
          } else {
            // Clone the source Resource onto the target Resource in S3.
            await this.client
              .copyObject(
                { key: `${contents.path}/db.sqlite` },
                { key: `${selector.path}/db.sqlite` },
                { trace },
              )
              .catch((err) => {
                if (err instanceof ObjectNotFoundError)
                  throw new ResourceNotFoundError(contents);

                throw err;
              });

            if (metadata) {
              await this.client.putObject(
                { key: `${selector.path}/metadata.json` },
                binaryToByteStream(new TextEncoder().encode(JSON.stringify(metadata))),
                { trace },
              );
            } else {
              await this.client
                .copyObject(
                  { key: `${contents.path}/metadata.json` },
                  { key: `${selector.path}/metadata.json` },
                  { trace },
                )
                .catch((err) => {
                  if (err instanceof ObjectNotFoundError) return;
                  throw err;
                });
            }

            // Replicate the created Resource locally.
            await this.get(selector, { trace, emit: false });
          }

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
      `[${S3Storage.name}] [${formatDuration(operation.duration)}] created ${selector.name}`,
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

    return res as InstanceFor<S>;
  }

  public async list(opts?: {
    parent?: Selector<'namespace' | 'database'> | null | undefined;
    trace?: Trace | null | undefined;
    emit?: boolean | null | undefined;
  }): Promise<Array<Selector>> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const parent = opts?.parent;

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
    selector: Selector,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<boolean> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    // Here, we explicitly skip considering the local cache, since we consider
    // S3 as the source of truth.
    const exists = await this.client
      .headObject(
        {
          key:
            selector.type === 'namespace'
              ? `${selector.path}/metadata.json`
              : `${selector.path}/db.sqlite`,
        },
        { trace },
      )
      .then(() => true)
      .catch((err) => {
        if (err instanceof ObjectNotFoundError) return false;
        throw err;
      });

    this.logger?.info(
      `[${S3Storage.name}] [${formatDuration(operation.duration)}] checked if ${selector.name} exists`,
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

  public async get<const S extends Selector>(
    selector: Selector,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<InstanceFor<S>> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    if (await this.cache.has(selector, { trace })) {
      // TODO (@juriadams): Only pull fresh if the locally replicated Resource
      // is stale.
      await this.cache.delete(selector, { trace });

      const [contents, metadata] = await Promise.all([
        this.client
          .getObject({ key: `${selector.path}/db.sqlite` }, { trace })
          .catch((err) => {
            if (err instanceof ObjectNotFoundError)
              throw new ResourceNotFoundError(selector);

            throw err;
          }),

        this.client
          .getObject({ key: `${selector.path}/metadata.json` }, { trace })
          .then(byteStreamToBinary)
          .then((binary) => JSON.parse(new TextDecoder().decode(binary)))
          .catch((err) => {
            if (err instanceof ObjectNotFoundError) return null;

            throw err;
          }),
      ]);

      await this.cache.create(selector, { trace, contents, metadata });
    } else {
      const [contents, metadata] = await Promise.all([
        this.client
          .getObject({ key: `${selector.path}/db.sqlite` }, { trace })
          .catch((err) => {
            if (err instanceof ObjectNotFoundError)
              throw new ResourceNotFoundError(selector);

            throw err;
          }),

        this.client
          .getObject({ key: `${selector.path}/metadata.json` }, { trace })
          .then(byteStreamToBinary)
          .then((binary) => JSON.parse(new TextDecoder().decode(binary)))
          .catch((err) => {
            if (err instanceof ObjectNotFoundError) return null;

            throw err;
          }),
      ]);

      await this.cache.create(selector, { trace, contents, metadata });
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
      `[${S3Storage.name}] [${formatDuration(operation.duration)}] retrieved ${selector.name}`,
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

    return res as InstanceFor<S>;
  }

  public async getMetadata<const S extends Selector>(
    selector: S,
    opts?: { trace?: Trace | null | undefined; emit?: boolean | null | undefined },
  ): Promise<S['type'] extends 'namespace' ? NamespaceMetadata : DatabaseMetadata> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const raw = (await this.cache.has(selector, { trace }))
      ? await this.cache.getMetadata(selector, { trace })
      : await this.client
          .getObject({ key: `${selector.path}/metadata.json` }, { trace })
          .then(byteStreamToBinary)
          .then(
            (binary) =>
              JSON.parse(new TextDecoder().decode(binary)) as
                | NamespaceMetadata
                | Omit<DatabaseMetadata, 'size'>,
          )
          .catch((err) => {
            if (err instanceof ObjectNotFoundError) return null;

            throw err;
          });

    // If no metadata was found for a Namespace, consider it non-existing.
    if (selector.type === 'namespace' && raw === null)
      throw new ResourceNotFoundError(selector);

    const metadata =
      selector.type === 'namespace'
        ? raw
        : {
            ...(raw ?? {}),
            size: await this.getSize(
              selector as Selector<'database' | 'snapshot' | 'branch'>,
              {
                trace,
              },
            ),
          };

    this.logger?.info(
      `[${S3Storage.name}] [${formatDuration(operation.duration)}] retrieved metadata of ${selector.name}`,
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
        ResourceGetMetadataEvent.type,
        new ResourceGetMetadataEvent({
          resource: selector,
          trace,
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
    opts?: { trace?: Trace | null | undefined; emit?: boolean | null | undefined },
  ): Promise<S['type'] extends 'namespace' ? NamespaceMetadata : DatabaseMetadata> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    // Check if the Resource exists.
    if (!(await this.has(selector, { trace, emit: false })))
      throw new ResourceNotFoundError(selector);

    const updated =
      selector.type === 'namespace'
        ? (metadata as NamespaceMetadata)
        : ({ ...metadata, size: undefined } as Omit<DatabaseMetadata, 'size'>);

    // If the Resource is replicated locally, update the metadata in the cache.
    if (await this.cache.has(selector, { trace })) {
      await this.cache.setMetadata(selector, updated, { trace });

      const modifications = this.modifications.get(selector.key);

      if (modifications) {
        modifications.modifications++;
      } else {
        this.modifications.set(selector.key, {
          modifications: 1,
          firstModification: Date.now(),
        });
      }
    } else {
      await this.client.putObject(
        { key: `${selector.path}/metadata.json` },
        binaryToByteStream(new TextEncoder().encode(JSON.stringify(updated))),
        { trace },
      );
    }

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
      `[${S3Storage.name}] [${formatDuration(operation.duration)}] set metadata of ${selector.name}`,
      {
        labels: {
          component_name: S3Storage.name,
          resource_key: selector.key,
        },
        metadata: {
          trace_id: trace,
          s3_host: this.client.host,
          s3_object: `${selector.path}/metadata.json`,
        },
      },
    );

    if (opts?.emit !== false)
      this.events?.emit(
        ResourceSetMetadataEvent.type,
        new ResourceSetMetadataEvent({ resource: selector, metadata: res, trace }),
      );

    return res as S['type'] extends 'namespace' ? NamespaceMetadata : DatabaseMetadata;
  }

  public async getSize(
    selector: Selector<'database' | 'snapshot' | 'branch'>,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<number> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const size = (await this.cache.has(selector, { trace }))
      ? await this.cache.getSize(selector, { trace })
      : await this.client
          .headObject({ key: `${selector.path}/db.sqlite` }, { trace })
          .then((head) => Number(head['content-length']))
          .catch((err) => {
            if (err instanceof ObjectNotFoundError)
              throw new ResourceNotFoundError(selector);

            throw err;
          });

    this.logger?.info(
      `[${S3Storage.name}] [${formatDuration(operation.duration)}] retrieved size of ${selector.name}`,
      {
        labels: {
          component_name: S3Storage.name,
          resource_key: selector.key,
        },
        metadata: {
          trace_id: trace,
          s3_host: this.client.host,
          s3_object: `${selector.path}/db.sqlite`,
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

  public async getContents(
    selector: Selector<'database' | 'snapshot' | 'branch'>,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<ByteStream> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const contents = (await this.cache.has(selector, { trace }))
      ? await this.cache.getContents(selector, { trace })
      : await this.client
          .getObject({ key: `${selector.path}/db.sqlite` }, { trace })
          .catch((err) => {
            if (err instanceof ObjectNotFoundError)
              throw new ResourceNotFoundError(selector);

            throw err;
          });

    this.logger?.info(
      `[${S3Storage.name}] [${formatDuration(operation.duration)}] retrieved contents of ${selector.name}`,
      {
        labels: {
          component_name: S3Storage.name,
          resource_key: selector.key,
        },
        metadata: {
          trace_id: trace,
          s3_host: this.client.host,
          s3_object: `${selector.path}/db.sqlite`,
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
    selector: Selector<'database' | 'snapshot' | 'branch'>,
    contents: ByteStream | Uint8Array | Selector<'database' | 'snapshot' | 'branch'>,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    // Check if the Resource exists.
    if (!(await this.has(selector, { trace, emit: false })))
      throw new ResourceNotFoundError(selector);

    switch (true) {
      case contents instanceof ByteStream: {
        // Split the ByteStream into two.
        const [cacheStream, s3Stream] = splitStream(contents);

        await Promise.all([
          (await this.cache.has(selector))
            ? this.cache.setContents(selector, cacheStream, { trace })
            : Promise.resolve(),
          this.client.putObject({ key: `${selector.path}/db.sqlite` }, s3Stream, {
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
          (await this.cache.has(selector))
            ? this.cache.setContents(selector, cacheStream, { trace })
            : Promise.resolve(),
          this.client.putObject({ key: `${selector.path}/db.sqlite` }, s3Stream, {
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
            (await this.cache.has(selector))
              ? this.cache.setContents(selector, cacheStream, { trace })
              : Promise.resolve(),
            this.client.putObject({ key: `${selector.path}/db.sqlite` }, s3Stream, {
              trace,
            }),
          ]);
        } else {
          // Clone the source Resource onto the target Resource in S3.
          await this.client
            .copyObject(
              { key: `${contents.path}/db.sqlite` },
              { key: `${selector.path}/db.sqlite` },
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

      default:
        throw new Error(
          'Contents must be provided either as `ByteStream`, `Uint8Array` or `Selector`',
        );
    }

    this.logger?.info(
      `[${S3Storage.name}] [${formatDuration(operation.duration)}] updated contents of ${selector.name}`,
      {
        labels: {
          component_name: S3Storage.name,
          resource_key: selector.key,
        },
        metadata: {
          trace_id: trace,
          s3_host: this.client.host,
          s3_object: `${selector.path}/db.sqlite`,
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
    selector: Selector<'database' | 'snapshot' | 'branch'>,
    query: Query,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<StatementResult<T>> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    // If the Resource is not replicated locally, replicate it.
    if (!(await this.cache.has(selector, { trace })))
      await this.get(selector, { trace, emit: false });

    // Query the Resource.
    const res = await this.cache.query(selector, query, { trace });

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

    // Invoke the synchronization of the Resource to S3. If not due for
    // synchronization yet, it will be skipped.
    this.synchronize({ resource: selector, trace }).catch((err) => {
      const error = err instanceof Error ? err : new Error(String(err));

      this.logger?.error(
        `[${S3Storage.name}] [${formatDuration(operation.duration)}] error during synchronization of ${selector.name}`,
        {
          labels: {
            component_name: S3Storage.name,
            resource_key: selector.key,
          },
          metadata: {
            trace_id: trace,
            s3_host: this.client.host,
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
    });

    this.logger?.info(
      `[${S3Storage.name}] [${formatDuration(operation.duration)}] queried ${selector.name}`,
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

    // If the Resource has any unsynchronized modifications, synchronize it.
    if (this.modifications.has(selector.key))
      await this.synchronize({ resource: selector, force: true, trace });

    // Remove the Resource from the local cache.
    await this.cache.delete(selector, { trace }).catch((err) => {
      if (err instanceof ResourceNotFoundError) return;
      throw err;
    });

    this.modifications.delete(selector.key);

    this.logger?.info(
      `[${S3Storage.name}] [${formatDuration(operation.duration)}] freed ${selector.name}`,
      {
        labels: {
          component_name: S3Storage.name,
          resource_key: selector.key,
        },
        metadata: {
          trace_id: trace,
          s3_host: this.client.host,
          s3_object: `${selector.path}/db.sqlite`,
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

    // Check if the Resource exists.
    if (!(await this.has(selector, { trace, emit: false })))
      throw new ResourceNotFoundError(selector);

    // Always delete the Resource from the local cache.
    await this.cache.delete(selector, { trace }).catch((err) => {
      if (err instanceof ResourceNotFoundError) return;
      throw err;
    });

    // Delete the Resource from S3.
    await Promise.all([
      this.client.deleteObject({ key: `${selector.path}/db.sqlite` }, { trace }),
      this.client.deleteObject({ key: `${selector.path}/metadata.json` }, { trace }),
    ]);

    this.modifications.delete(selector.key);

    this.logger?.info(
      `[${S3Storage.name}] [${formatDuration(operation.duration)}] deleted ${selector.name}`,
      {
        labels: {
          component_name: S3Storage.name,
          resource_key: selector.key,
        },
        metadata: {
          trace_id: trace,
          s3_host: this.client.host,
          s3_object: `${selector.path}/db.sqlite`,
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
