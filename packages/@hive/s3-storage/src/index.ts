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
  UnexpectedErrorEvent,
} from '@hive/sdk/events';
import { formatDuration } from '@hive/sdk/format';
import type { Logger } from '@hive/sdk/logger';
import { Namespace, type NamespaceMetadata } from '@hive/sdk/namespace';
import { Operation, type Trace } from '@hive/sdk/operation';
import { isWrite, type Query, type QueryResult, type Row } from '@hive/sdk/query';
import {
  type InstanceFor,
  type MetadataFor,
  type ReturnedMetadataFor,
  Selector,
} from '@hive/sdk/selector';
import { SQLITE_FIXTURE } from '@hive/sdk/sqlite';
import { Storage } from '@hive/sdk/storage';
import {
  ByteStream,
  binaryToByteStream,
  byteStreamToBinary,
  splitStream,
} from '@hive/streams';
import { ObjectNotFoundError, S3Client, type S3ClientConfig } from '@/s3-client';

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
  onError?: ((event: UnexpectedErrorEvent) => void) | null | undefined;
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
   * Interval in milliseconds at which Resources are checked for unsynchronized
   * modifications and synchornization will be triggered if necessary.
   */
  private readonly syncInterval: number;

  /**
   * Error handler to invoke when an error occurs inside of a background
   * synchronization operation.
   */
  private readonly onError: ((event: UnexpectedErrorEvent) => void) | null;

  /**
   * Map keeping track of all currently managed Resources.
   */
  public readonly managed: Map<
    string,
    {
      modifications: {
        pending: number;
        first: number | null;
      };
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

    this.managed = new Map<
      string,
      {
        modifications: {
          pending: number;
          first: number | null;
        };
      }
    >();

    /**
     * Internal timer which periodically checks which managed Binding instances
     * have unsynchronized modifications older than the configured synchronization
     * interval and synchronizes them.
     */
    setInterval(() => this.synchronize(), this.syncInterval);
  }

  /**
   * Synchronize pending changes made to a Resource with S3.
   *
   * If the specified Resource does not have any pending changes, synchronization
   * will be skipped.
   *
   * @param selector Selector of the Resource to synchronize.
   * @param opts Options for synchronizing the Resource.
   * @param opts.trace Trace to use for the synchronization operation.
   * @param opts.force Whether to force the synchronization of the Resource.
   *
   * @returns Promise resolving when the Resource has been synchronized.
   */
  public async synchronizeResource(
    selector: Selector,
    opts?: {
      trace?: Trace | null | undefined;
      force?: boolean | null | undefined;
    },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const force = opts?.force ?? false;

    const operation = new Operation({ trace });

    // Check if the Resource is managed or cached.
    if (
      !this.managed.has(selector.key) ||
      !(await this.cache.has(selector, { trace, emit: false }))
    )
      return;

    if (!force) {
      // If the Resource is not currently managed, skip.
      const state = this.managed.get(selector.key);
      if (!state) return;

      // Check if the number of pending modifications exceeds the threshold.
      const thresholdExceeded =
        state.modifications.pending >= this.maxUnsyncedModifications;

      // Check if the duration since the last synchronization exceeds
      // the threshold.
      const durationExceeded =
        state.modifications.first &&
        Date.now() - state.modifications.first >= this.maxUnsyncedDuration;

      if (!(thresholdExceeded || durationExceeded)) return;
    }

    if (selector.type === 'namespace') {
      const metadata = await this.cache
        .getMetadata(selector, { emit: false })
        .catch((err) => {
          if (err instanceof ResourceNotFoundError) return null;
          throw err;
        });

      await this.client.putObject(
        { key: `${selector.path}/metadata.json` },
        binaryToByteStream(new TextEncoder().encode(JSON.stringify(metadata ?? {}))),
        {
          trace,
        },
      );
    } else {
      const [contents, metadata] = await Promise.all([
        await this.cache.getContents(
          selector as Selector<'database' | 'snapshot' | 'branch'>,
          { emit: false },
        ),

        this.cache
          .getMetadata(selector as Selector<'database' | 'snapshot' | 'branch'>)
          .catch((err) => {
            if (err instanceof ResourceNotFoundError) return null;
            throw err;
          }),
      ]);

      await Promise.all([
        this.client.putObject({ key: `${selector.path}/db.sqlite` }, contents, {
          trace,
        }),

        this.client.putObject(
          { key: `${selector.path}/metadata.json` },
          binaryToByteStream(new TextEncoder().encode(JSON.stringify(metadata))),
          {
            trace,
          },
        ),
      ]);
    }

    // Reset the Resource state.
    this.managed.set(selector.key, {
      modifications: {
        pending: 0,
        first: null,
      },
    });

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
  }

  /**
   * Synchronize all pending changes made to all Resources with S3.
   *
   * @param opts Options for synchronizing the Resources.
   * @param opts.force Whether to force the synchronization of the Resource.
   * @param opts.trace Trace to use for the synchronization operation.
   *
   * @return Promise resolving when all Resources have been synchronized.
   */
  public async synchronize(opts?: {
    force?: boolean | null | undefined;
    trace?: Trace | null | undefined;
  }): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const force = opts?.force ?? false;

    const operation = new Operation({ trace });

    const res = await Promise.all(
      this.managed
        .keys()
        .map((key) => new Selector(key))
        .map((selector) =>
          this.synchronizeResource(selector, { force, trace }).catch((err) => {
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
              new UnexpectedErrorEvent({
                trace,
                error,
              }),
            );
          }),
        ),
    );

    this.logger?.info(
      `[${S3Storage.name}] [${formatDuration(operation.duration)}] ${res.length > 0 ? `synchronized ${res.length} resources` : 'no resources to synchronize'}`,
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

    // Start the cache instance.
    await this.cache.start({ trace });

    // Ensure the configured S3 bucket is accessible.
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

    // Synchronize all pending modifications.
    await this.synchronize({ trace, force: true });

    // Stop the cache instance.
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

    const parent = selector.parent;

    // Check if the parent Resource exists.
    if (checkParent && parent && !(await this.has(parent, { trace, emit: false })))
      throw new ResourceNotFoundError(parent);

    // Check if the Resource exists.
    if (await this.has(selector, { trace, emit: false }))
      throw new ResourceExistsError(selector);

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
        )?.contents ?? SQLITE_FIXTURE;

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
              emit: false,
              trace,
              contents: cacheStream,
              metadata,
              checkParent: false,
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
              emit: false,
              trace,
              contents: cacheStream,
              metadata,
              checkParent: false,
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
          if (await this.cache.has(contents, { trace, emit: false })) {
            const stream = await this.cache.getContents(contents, { trace, emit: false });

            const [cacheStream, s3Stream] = splitStream(stream);

            const meta =
              metadata ??
              (await this.cache.getMetadata(contents, { trace, emit: false }));

            // Create the Resource in the local cache and in S3.
            await Promise.all([
              this.cache.create(selector, {
                trace,
                emit: false,
                contents: cacheStream,
                metadata: meta,
                checkParent: false,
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
    } else {
      const metadata =
        (
          opts as {
            metadata?: NamespaceMetadata | null | undefined;
          }
        )?.metadata ?? {};

      // Create the Resource in S3.
      await this.client.putObject(
        { key: `${selector.path}/metadata.json` },
        binaryToByteStream(new TextEncoder().encode(JSON.stringify(metadata))),
        { trace },
      );

      // Create the Resource in the local cache.
      await this.cache.create(selector, {
        trace,
        emit: false,
        metadata,
        checkParent: false,
      });
    }

    // Add the Resource to the managed state.
    this.managed.set(selector.key, {
      modifications: {
        pending: 0,
        first: null,
      },
    });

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

    if (emit)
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
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: StorageListEvent.type,
      trace,
    });

    const parent = opts?.parent;

    // Check if the parent Resource exists.
    if (parent && !(await this.has(parent, { trace, emit: false })))
      throw new ResourceNotFoundError(parent);

    const resources: Array<Selector> = [];

    await Promise.all(
      (!parent || parent.type === 'namespace'
        ? [
            { segment: 'namespaces', type: 'namespace' as const },
            { segment: 'databases', type: 'database' as const },
          ]
        : [
            { segment: 'snapshots', type: 'snapshot' as const },
            { segment: 'branches', type: 'branch' as const },
          ]
      ).map(async ({ segment, type }) => {
        const prefix = parent ? `${parent.path}/${segment}/` : `${segment}/`;
        const paths = await this.client.listObjects(prefix, '/', { trace });

        await Promise.all(
          paths.map(async (path) => {
            const parts = (path.endsWith('/') ? path.slice(0, -1) : path).split('/');
            if (parts.length === 0) return;

            const id = parts.at(-1) ? decodeURIComponent(parts.at(-1)!) : null;
            if (!id) return;

            // For each sub-directory, check whether it contains all the required
            // files.
            const exists = await this.client
              .headObject(
                {
                  key: `${prefix}${id}/${type === 'namespace' ? 'metadata.json' : 'db.sqlite'}`,
                },
                { trace },
              )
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

    if (emit)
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
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: StorageHasEvent.type,
      trace,
    });

    // Check whether the Resource exists in S3. We explicitly do not consider
    // the local cache, since S3 acts as the source of truth.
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

    if (emit)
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
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: StorageGetEvent.type,
      trace,
    });

    if (selector.type === 'namespace') {
      // If the Resource is replicated, retrieve it from the cache,
      // else from S3.
      if (await this.cache.has(selector, { trace, emit: false })) {
        await this.cache.get(selector, { trace, emit: false });
      } else {
        const metadata = await this.getMetadata(selector, { trace, emit: false });

        await this.cache.create(selector, {
          trace,
          emit: false,
          metadata,
          checkParent: false,
        });
      }
    } else {
      // If the Resource is replicated, retrieve it from the cache,
      // else from S3.
      if (await this.cache.has(selector, { trace, emit: false })) {
        // TODO (@juriadams): Only pull fresh if the locally replicated Resource
        // is stale.
        await this.cache.delete(selector, { trace, emit: false });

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

        await this.cache.create(selector, {
          trace,
          emit: false,
          contents,
          metadata,
          checkParent: false,
        });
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

        await this.cache.create(selector, {
          trace,
          emit: false,
          contents,
          metadata,
          checkParent: false,
        });
      }
    }

    // Add the Resource to the managed state.
    this.managed.set(selector.key, {
      modifications: {
        pending: 0,
        first: null,
      },
    });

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

    if (emit)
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

    // If the Resource is replicated, retrieve its metadata from the cache,
    // else from S3.
    const raw = (await this.cache.has(selector, { trace, emit: false }))
      ? await this.cache.getMetadata(selector, { trace, emit: false })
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
        ? (raw ?? {})
        : {
            ...(raw ?? {}),
            size: await this.getSize(
              selector as Selector<'database' | 'snapshot' | 'branch'>,
              {
                trace,
                emit: false,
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

    if (emit)
      this.events?.emit(
        ResourceGetMetadataEvent.type,
        new ResourceGetMetadataEvent({
          resource: selector,
          trace,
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

    // Ensure the `size` is not stored for Databases.
    const updated =
      selector.type === 'namespace'
        ? metadata
        : {
            ...metadata,
            size: undefined,
          };

    // If the Resource is replicated, update the metadata in the cache.
    if (await this.cache.has(selector, { trace, emit: false })) {
      await this.cache.setMetadata(selector, updated, { trace, emit: false });

      const state = this.managed.get(selector.key);

      if (state) {
        state.modifications.pending++;
        state.modifications.first = state.modifications.first ?? Date.now();
      } else {
        this.managed.set(selector.key, {
          modifications: {
            pending: 1,
            first: Date.now(),
          },
        });
      }
    } else {
      await this.client.putObject(
        { key: `${selector.path}/metadata.json` },
        binaryToByteStream(new TextEncoder().encode(JSON.stringify(updated))),
        { trace },
      );
    }

    // Retrieve the size fresh for Databases.
    const res =
      selector.type === 'namespace'
        ? updated
        : {
            ...updated,
            size: await this.getSize(
              selector as Selector<'database' | 'snapshot' | 'branch'>,
              {
                trace,
                emit: false,
              },
            ),
          };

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

    if (emit)
      this.events?.emit(
        ResourceSetMetadataEvent.type,
        new ResourceSetMetadataEvent({
          resource: selector,
          metadata: res as MetadataFor<Selector>,
          trace,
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

    // If the Resource is replicated, retrieve its size from the cache,
    // else from S3.
    const size = (await this.cache.has(selector, { trace, emit: false }))
      ? await this.cache.getSize(selector, { trace, emit: false })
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

    if (emit)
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
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: ResourceGetContentsEvent.type,
      trace,
    });

    // If the Resource is replicated, retrieve its contents from
    // the cache, else from S3.
    const contents = (await this.cache.has(selector, { trace, emit: false }))
      ? await this.cache.getContents(selector, { trace, emit: false })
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

    if (emit)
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
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: ResourceSetContentsEvent.type,
      trace,
    });

    // Check if the Resource exists.
    if (!(await this.has(selector, { trace, emit: false })))
      throw new ResourceNotFoundError(selector);

    switch (true) {
      case contents instanceof ByteStream: {
        // Split the ByteStream into two.
        const [cacheStream, s3Stream] = splitStream(contents);

        await Promise.all([
          (await this.cache.has(selector, { trace, emit: false }))
            ? this.cache.setContents(selector, cacheStream, { trace, emit: false })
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
          (await this.cache.has(selector, { trace, emit: false }))
            ? this.cache.setContents(selector, cacheStream, { trace, emit: false })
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
        if (await this.cache.has(contents, { trace, emit: false })) {
          const stream = await this.cache.getContents(contents, { trace, emit: false });

          const [cacheStream, s3Stream] = splitStream(stream);

          // Create the Resource in the local cache and in S3.
          await Promise.all([
            (await this.cache.has(selector, { trace, emit: false }))
              ? this.cache.setContents(selector, cacheStream, { trace, emit: false })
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

    if (emit)
      this.events?.emit(
        ResourceSetContentsEvent.type,
        new ResourceSetContentsEvent({ resource: selector, trace }),
      );
  }

  public async query<T extends ReadonlyArray<Row>>(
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

    // If the Resource does not exist in the cache, retrieve it from S3.
    if (!(await this.cache.has(selector, { trace, emit: false })))
      await this.get(selector, { trace, emit: false });

    // Query the replicated Resource.
    const res = await this.cache.query(selector, query, { trace, emit: false });

    // If the query modified the Resource, increment its modification count.
    if (isWrite(query.statements)) {
      const state = this.managed.get(selector.key);

      if (state) {
        state.modifications.pending++;
        state.modifications.first = state.modifications.first ?? Date.now();
      } else {
        this.managed.set(selector.key, {
          modifications: {
            pending: 1,
            first: Date.now(),
          },
        });
      }
    }

    // Synchronize modifications to S3, if due.
    this.synchronizeResource(selector, { trace }).catch((err) => {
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
        new UnexpectedErrorEvent({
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

    if (emit)
      this.events?.emit(
        ResourceQueryEvent.type,
        new ResourceQueryEvent({ resource: selector, query, trace }),
      );

    return res as QueryResult<T>;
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

    // Synchronize the Resource to S3, if due.
    await this.synchronizeResource(selector, { force: true, trace });

    // Remove the Resource from the local cache.
    await this.cache.delete(selector, { trace, emit: false }).catch((err) => {
      if (err instanceof ResourceNotFoundError) return;
      throw err;
    });

    // Remove the Resource state.
    this.managed.delete(selector.key);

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

    if (emit)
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
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: StorageDeleteEvent.type,
      trace,
    });

    // Check if the Resource exists.
    if (!(await this.has(selector, { trace, emit: false })))
      throw new ResourceNotFoundError(selector);

    const files =
      selector.type === 'namespace' ? ['metadata.json'] : ['metadata.json', 'db.sqlite'];

    // Delete the Resource from S3.
    await Promise.all(
      files.map((file) =>
        this.client.deleteObject({ key: `${selector.path}/${file}` }, { trace }),
      ),
    );

    // Delete the Resource from the local cache.
    await this.cache.delete(selector, { trace, emit: false }).catch((err) => {
      if (err instanceof ResourceNotFoundError) return;
      throw err;
    });

    // Remove the Resource state.
    this.managed.delete(selector.key);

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

    if (emit)
      this.events?.emit(
        StorageDeleteEvent.type,
        new StorageDeleteEvent({ resource: selector, trace }),
      );
  }
}
