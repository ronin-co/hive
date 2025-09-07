import { createWriteStream } from 'node:fs';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { resolve as resolvePath } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { ReadableStream as WebReadableStream } from 'node:stream/web';
import type { Connection } from '@hive/sdk/connection';
import { Database, type DatabaseMetadata } from '@hive/sdk/database';
import type { Driver } from '@hive/sdk/driver';
import {
  ResourceExistsError,
  ResourceNotFoundError,
  serializeError,
} from '@hive/sdk/errors';
import {
  type EventEmitter,
  type EventMap,
  ResourceGetContentsEvent,
  ResourceGetMetadataEvent,
  ResourceSetContentsEvent,
  ResourceTransactionEvent,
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
import { Index } from '@hive/sdk/index';
import type { Logger } from '@hive/sdk/logger';
import { Namespace, type NamespaceMetadata } from '@hive/sdk/namespace';
import { Operation, type Trace } from '@hive/sdk/operation';
import { type InstanceFor, type MetadataFor, Selector } from '@hive/sdk/selector';
import { SQLITE_FIXTURE } from '@hive/sdk/sqlite';
import { type CreateResourceOptions, Storage } from '@hive/sdk/storage';
import {
  isWrite,
  type RowObject,
  type RowValues,
  type Transaction,
  type TransactionResult,
} from '@hive/sdk/transaction';
import {
  ByteStream,
  binaryToByteStream,
  byteStreamToBinary,
  splitStream,
} from '@hive/streams';
import { ObjectNotFoundError, S3Client, type S3ClientConfig } from '@/s3-client';

// TODO: Add internal `pending` state for various operations.
// TODO: Properly implement `modifiedAt` tracking of Resources.
// TODO: Properly test synchronization of Resources.

export type S3StorageConfig = {
  /**
   * S3 configuration.
   */
  s3: S3ClientConfig;

  /**
   * Directory to use for caching Resource contents on the local filesystem.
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
   * `Logger` instance to use for logging.
   */
  logger?: Logger | null | undefined;

  /**
   * `EventEmitter` instance to emit events through.
   */
  events?: EventEmitter<EventMap> | null | undefined;

  /**
   * Interval in milliseconds at which open Resources shall be synchronized
   * with S3.
   *
   * @default `900_000` // 15 * 60 * 1000, equal to 15 minutes.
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
   * Directory to use for caching Resource contents on the local filesystem.
   */
  private readonly dir: string;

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
   * Interval in milliseconds at which open Resources shall be synchronized
   * with S3.
   */
  private readonly syncInterval: number;

  /**
   * Error handler to invoke when an error occurs inside of a background
   * synchronization operation.
   */
  private readonly onError: ((event: UnexpectedErrorEvent) => void) | null;

  /**
   * Index instance to use for managing the index of Resources.
   */
  private index: Index | null = null;

  /**
   * Map containing references to all currently open Resources.
   */
  public readonly open = new Map<
    Selector['key'],
    {
      resource: Database | Namespace;
      metadata:
        | (DatabaseMetadata & { synchronizedAt: Date | null })
        | (NamespaceMetadata & { synchronizedAt: Date | null });
      connection: Connection | null;
    }
  >();

  /**
   * Map containing references to pending operations.
   */
  public pending: {
    start: Promise<S3Storage> | null;
    stop: Promise<S3Storage> | null;
  };

  /**
   * Map keeping track of all Resource which currently have synchronizations
   * scheduled for them.
   */
  private readonly scheduled = new Map<string, Timer>();

  constructor(config: S3StorageConfig) {
    super();

    this.dir = config.dir;
    this.driver = config.driver;
    this.logger = config.logger ?? null;
    this.events = config.events ?? null;
    this.syncInterval = config.syncInterval ?? 15 * 60 * 1000;
    this.onError = config.onError ?? null;

    this.pending = {
      start: null,
      stop: null,
    };

    this.client = new S3Client({
      logger: this.logger,
      ...config.s3,
    });
  }

  /**
   * Synchronize a specific Resource that has been modified since its last
   * synchronization with S3.
   *
   * If the specified Resource has not been modified since the last
   * synchronization, synchronization will be skipped.
   *
   * @param selector Selector of the Resource to synchronize.
   * @param opts Options for synchronizing the Resource.
   *
   * @returns Promise resolving when the Resource has been synchronized.
   */
  public async synchronizeResource(
    /**
     * Selector of the Resource to synchronize.
     */
    selector: Selector,
    opts?: {
      /**
       * Trace to associate the operation with.
       *
       * @default `null`
       */
      trace?: Trace | null | undefined;

      /**
       * Whether to force the synchronization of the Resource.
       *
       * @default `false`
       */
      force?: boolean | null | undefined;
    },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const force = opts?.force ?? false;

    const operation = new Operation({ trace });

    const cached = this.open.get(selector.key);

    // If the Resource is not cached, skip.
    if (!cached) return;

    // If the Resource has no synchronization scheduled, skip.
    const scheduled = this.scheduled.get(selector.key);
    if (!force && !scheduled) return;

    switch (selector.type) {
      case 'database':
      case 'snapshot':
      case 'branch': {
        const contents = await cached.connection!.getContents();
        const metadata = cached.metadata as DatabaseMetadata;

        // Update the size of the Resource.
        metadata.size = contents.length;

        // Upload the latest contents and metadata to S3.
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

        // Write the latest metadata to disk.
        await writeFile(
          resolvePath(this.dir, selector.path, 'metadata.json'),
          JSON.stringify(metadata),
        );

        // Update the latest metadata in the index.
        this.index?.update(selector, metadata);

        break;
      }

      case 'namespace': {
        // Upload the latest metadata to S3.
        await this.client.putObject(
          { key: `${selector.path}/metadata.json` },
          binaryToByteStream(new TextEncoder().encode(JSON.stringify(cached.metadata))),
          {
            trace,
          },
        );

        break;
      }
    }

    // Update the `synchronizedAt` timestamp.
    cached.metadata.synchronizedAt = new Date();

    // Remove the synchronization schedule.
    if (scheduled) clearTimeout(scheduled);
    this.scheduled.delete(selector.key);

    this.logger?.info('synchronized resource', {
      module: S3Storage.name,
      resource: selector.key,
      trace,
      dur: formatDuration(operation.duration),
    });
  }

  /**
   * Synchronize all Resources that have been modified since their last
   * synchronization with S3.
   *
   * @param opts Options for synchronizing the Resources.
   *
   * @return Promise resolving when all Resources have been synchronized.
   */
  public async synchronizeResources(opts?: {
    /**
     * Trace to associate the operation with.
     *
     * @default `null`
     */
    trace?: Trace | null | undefined;

    /**
     * Whether to force the synchronization of all Resources.
     *
     * @default `false`
     */
    force?: boolean | null | undefined;
  }): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const force = opts?.force ?? false;

    const operation = new Operation({ trace });

    await Promise.all(
      this.scheduled
        .keys()
        .map((key) => new Selector(key))
        .map((selector) =>
          this.synchronizeResource(selector, { force, trace }).catch((err) => {
            const error = err instanceof Error ? err : new Error(String(err));

            this.logger?.error(`error synchronizing resource (${error.message})`, {
              module: S3Storage.name,
              resource: selector.key,
              trace,
              dur: formatDuration(operation.duration),
              err: JSON.stringify(serializeError(error)),
            });

            this.onError?.(
              new UnexpectedErrorEvent({
                trace,
                error,
              }),
            );
          }),
        ),
    );
  }

  /**
   * Schedule the synchronization of a specific Resource.
   *
   * No-op if the Resource is already scheduled for synchronization.
   *
   * @param selector Selector of the Resource to schedule the synchronization of.
   * @param opts Options for scheduling the synchronization of the Resource.
   *
   * @returns Promise resolving when the Resource has been scheduled for synchronization.
   */
  public async scheduleResource(
    selector: Selector,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    // If already scheduled, skip.
    if (this.scheduled.has(selector.key)) return;

    this.scheduled.set(
      selector.key,
      setTimeout(
        () =>
          this.synchronizeResource(selector, { trace })
            .then(() => {
              this.scheduled.delete(selector.key);
            })
            .catch((err) => {
              const error = err instanceof Error ? err : new Error(String(err));

              this.logger?.error(`error synchronizing resource (${error.message})`, {
                module: S3Storage.name,
                resource: selector.key,
                trace,
                dur: formatDuration(operation.duration),
                err: JSON.stringify(serializeError(error)),
              });

              this.onError?.(
                new UnexpectedErrorEvent({
                  trace,
                  error,
                }),
              );

              this.scheduled.delete(selector.key);

              // Schedule a new synchronization for the Resource.
              this.scheduleResource(selector, { trace });
            }),
        this.syncInterval,
      ),
    );

    this.logger?.info('scheduled resource for synchronization', {
      module: S3Storage.name,
      resource: selector.key,
      trace,
      dur: formatDuration(operation.duration),
    });
  }

  /**
   * Synchronize the state of the Index with S3.
   *
   * @param opts Options for synchronizing the Index.
   *
   * @returns Promise resolving when the Index has been synchronized.
   */
  public async synchronizeIndex(opts?: {
    /**
     * Trace to associate the operation with.
     *
     * @default `null`
     */
    trace?: Trace | null | undefined;

    /**
     * Whether to emit an event when the Index has been synchronized.
     *
     * @default `true`
     */
    emit?: boolean | null | undefined;
  }): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const _emit = opts?.emit ?? true;

    const operation = new Operation({
      trace,
    });

    if (!this.index) return;

    const contents = await this.index.connection.getContents();

    await this.client.putObject({ key: 'index.sqlite' }, contents, {
      trace,
    });

    this.logger?.info('synchronized index with s3', {
      module: S3Storage.name,
      trace: trace,
      dur: formatDuration(operation.duration),
    });
  }

  /**
   * Start the `S3Storage` instance.
   *
   * @param opts Options for starting the `S3Storage` instance.
   *
   * @returns Promise resolving with the `S3Storage` instance once it
   * has finished starting.
   *
   * @throws `Error` if an error prevents the `S3Storage` from starting.
   *
   * @emits `StorageStartEvent` when the `S3Storage` instance has started.
   */
  public async start(opts?: {
    /**
     * Trace to associate the operation with.
     *
     * @default `null`
     */
    trace?: Trace | null | undefined;

    /**
     * Whether to emit a `StorageStartEvent` when the `S3Storage` instance
     * has started.
     *
     * @default `true`
     */
    emit?: boolean | null | undefined;
  }): Promise<this> {
    // If a start operation is already pending, return the existing promise.
    if (this.pending.start) return this.pending.start as ReturnType<typeof this.start>;

    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: StorageStartEvent.type,
      trace,
    });

    // biome-ignore lint/suspicious/noAsyncPromiseExecutor: Implementation.
    this.pending.start = new Promise<S3Storage>(async (resolve, reject) => {
      try {
        // Create the local directory.
        await mkdir(this.dir, { recursive: true });

        const path = resolvePath(this.dir, 'index.sqlite');

        if (!this.index) {
          // If a local Index database exists, delete it.
          await rm(path, { force: true });

          // Fetch the latest Index state from S3.
          await this.client
            .getObject({ key: 'index.sqlite' }, { trace })
            .then((res) =>
              writeFile(path, new Uint8Array()).then(() => {
                const writer = createWriteStream(path);

                return pipeline(
                  Readable.fromWeb(res.stream as unknown as WebReadableStream),
                  writer,
                );
              }),
            )
            .catch(async (err) => {
              if (err instanceof ObjectNotFoundError) {
                this.logger?.info('no previous index state found', {
                  module: S3Storage.name,
                  trace: trace,
                  dur: formatDuration(operation.duration),
                });

                // Create an empty Index database.
                await writeFile(path, SQLITE_FIXTURE);

                return;
              }

              throw err;
            });

          this.index = new Index({
            storage: this,
            connection: await this.driver.open(path, {
              trace: crypto.randomUUID(),
            }),
          });

          // Start the Index. Resolves if the index was provided with existing
          // state, performs an initial index if not.
          await this.index.start({ trace, emit: false });

          // Synchronize the Index with S3.
          await this.synchronizeIndex({ trace, emit: false });
        }

        this.logger?.info('initialized storage instance', {
          module: S3Storage.name,
          trace: trace,
          dur: formatDuration(operation.duration),
        });

        if (emit)
          this.events?.emit(StorageStartEvent.type, new StorageStartEvent({ trace }));

        resolve(this);
      } catch (err) {
        reject(err);
      }
    });

    return this.pending.start as ReturnType<typeof this.start>;
  }

  /**
   * Stop the `S3Storage` instance.
   *
   * @param opts Options for stopping the `S3Storage` instance.
   *
   * @returns Promise resolving with the `S3Storage` instance once it
   * has finished stopping.
   *
   * @throws `Error` if an error prevents the `S3Storage` from stopping.
   *
   * @emits `StorageStopEvent` when the `S3Storage` instance has stopped.
   */
  public async stop(opts?: {
    /**
     * Trace to associate the operation with.
     *
     * @default `null`
     */
    trace?: Trace | null | undefined;

    /**
     * Whether to emit a `StorageStopEvent` when the `S3Storage` instance
     * has stopped.
     *
     * @default `true`
     */
    emit?: boolean | null | undefined;
  }): Promise<this> {
    // If a stop operation is already pending, return the existing promise.
    if (this.pending.stop) return this.pending.stop as ReturnType<typeof this.stop>;

    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: StorageStopEvent.type,
      trace,
    });

    // biome-ignore lint/suspicious/noAsyncPromiseExecutor: Implementation.
    this.pending.stop = new Promise<S3Storage>(async (resolve, reject) => {
      try {
        // Persist the Index to S3.
        await this.synchronizeIndex({ trace, emit: false });

        // Close the index.
        await this.index?.stop();
        this.index = null;

        // Synchronize all pending modifications.
        await this.synchronizeResources({ trace, force: true });

        this.logger?.info('closed storage instance', {
          module: S3Storage.name,
          trace: trace,
          dur: formatDuration(operation.duration),
        });

        if (emit)
          this.events?.emit(StorageStopEvent.type, new StorageStopEvent({ trace }));

        resolve(this);
      } catch (err) {
        reject(err);
      }
    });

    return this.pending.stop as ReturnType<typeof this.stop>;
  }

  /**
   * Create a new Resource.
   *
   * @param selector Selector of the Resource to create.
   * @param opts Options for creating the Resource.
   *
   * @returns Promise resolving with the created Resource.
   *
   * @throws `ResourceNotFoundError` if the parent Resource does not exist.
   * @throws `ResourceExistsError` if the Resource already exists.
   *
   * @emits `StorageCreateEvent` when the Resource has been created.
   */
  public async create<const S extends Selector>(
    /**
     * Selector of the Resource to create.
     */
    selector: S,
    opts?: CreateResourceOptions<S>,
  ): Promise<{
    resource: InstanceFor<S>;
    metadata: MetadataFor<S>;
  }> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;
    const checkParent = opts?.checkParent ?? true;

    const operation = new Operation({
      type: StorageCreateEvent.type,
      trace,
    });

    const parent = selector.parent;

    if (!this.index)
      throw new Error(
        `Index has not been initialized. Please initialize the ${S3Storage.name} instance first by invoking the '.start' method.`,
      );

    // Check if the parent Resource exists.
    if (checkParent && parent && !(await this.has(parent, { trace, emit: false })))
      throw new ResourceNotFoundError(parent);

    // Check if the Resource exists.
    if (await this.has(selector, { trace, emit: false }))
      throw new ResourceExistsError(selector);

    let resource: InstanceFor<S>;
    let metadata: DatabaseMetadata | NamespaceMetadata;

    switch (selector.type) {
      case 'database':
      case 'snapshot':
      case 'branch': {
        const contents =
          (opts as CreateResourceOptions<Selector<'database' | 'snapshot' | 'branch'>>)
            ?.contents ?? SQLITE_FIXTURE;

        switch (true) {
          case contents instanceof ByteStream: {
            metadata = {
              key: selector.key,
              type: selector.type,
              parent: selector.parent?.key ?? null,
              size: contents.length,
              indexedAt: new Date(),
              createdAt: new Date(),
              modifiedAt: null,
            } satisfies DatabaseMetadata;

            const [contentsCacheStream, contentsS3Stream] = splitStream(contents);

            const [metadataCacheStream, metadataS3Stream] = splitStream(
              binaryToByteStream(new TextEncoder().encode(JSON.stringify(metadata))),
            );

            const dir = resolvePath(this.dir, selector.path);

            // Create the directory for the Resource.
            await mkdir(dir, { recursive: true });

            // Create the Resource in the local cache and in S3.
            await Promise.all([
              writeFile(resolvePath(dir, 'db.sqlite'), new Uint8Array()).then(() => {
                const writer = createWriteStream(resolvePath(dir, 'db.sqlite'));

                return pipeline(
                  Readable.fromWeb(
                    contentsCacheStream.stream as unknown as WebReadableStream,
                  ),
                  writer,
                );
              }),

              writeFile(resolvePath(dir, 'metadata.json'), new Uint8Array()).then(() => {
                const writer = createWriteStream(resolvePath(dir, 'metadata.json'));

                return pipeline(
                  Readable.fromWeb(
                    metadataCacheStream.stream as unknown as WebReadableStream,
                  ),
                  writer,
                );
              }),

              this.client.putObject(
                { key: `${selector.path}/db.sqlite` },
                contentsS3Stream,
                {
                  trace,
                },
              ),

              this.client.putObject(
                { key: `${selector.path}/metadata.json` },
                metadataS3Stream,
                {
                  trace,
                },
              ),
            ]);

            resource =
              selector instanceof Database
                ? (selector as unknown as InstanceFor<S>)
                : (new Database({
                    type: selector.type,
                    id: selector.id,
                    parent: selector.parent as Selector<'namespace' | 'database'>,
                    storage: this,
                  }) as InstanceFor<S>);

            // Assign the `Storage` instance to the Resource.
            resource.storage = this;

            // Add the Resource to the Index.
            this.index.add(selector, metadata);

            // Store the open Resource.
            this.open.set(selector.key, {
              resource: resource as Database,
              metadata: {
                ...metadata,
                synchronizedAt: new Date(),
              },
              connection: await this.driver.open(resolvePath(dir, 'db.sqlite'), {
                trace,
              }),
            });

            break;
          }

          case contents instanceof Uint8Array: {
            const stream = binaryToByteStream(contents);

            metadata = {
              key: selector.key,
              type: selector.type,
              parent: selector.parent?.key ?? null,
              size: contents.length,
              indexedAt: new Date(),
              createdAt: new Date(),
              modifiedAt: null,
            } satisfies DatabaseMetadata;

            const [contentsCacheStream, contentsS3Stream] = splitStream(stream);

            const [metadataCacheStream, metadataS3Stream] = splitStream(
              binaryToByteStream(new TextEncoder().encode(JSON.stringify(metadata))),
            );

            const dir = resolvePath(this.dir, selector.path);

            // Create the directory for the Resource.
            await mkdir(dir, { recursive: true });

            // Create the Resource in the local cache and in S3.
            await Promise.all([
              writeFile(resolvePath(dir, 'db.sqlite'), new Uint8Array()).then(() => {
                const writer = createWriteStream(resolvePath(dir, 'db.sqlite'));

                return pipeline(
                  Readable.fromWeb(
                    contentsCacheStream.stream as unknown as WebReadableStream,
                  ),
                  writer,
                );
              }),

              writeFile(resolvePath(dir, 'metadata.json'), new Uint8Array()).then(() => {
                const writer = createWriteStream(resolvePath(dir, 'metadata.json'));

                return pipeline(
                  Readable.fromWeb(
                    metadataCacheStream.stream as unknown as WebReadableStream,
                  ),
                  writer,
                );
              }),

              this.client.putObject(
                { key: `${selector.path}/db.sqlite` },
                contentsS3Stream,
                { trace },
              ),

              this.client.putObject(
                { key: `${selector.path}/metadata.json` },
                metadataS3Stream,
                { trace },
              ),
            ]);

            resource =
              selector instanceof Database
                ? (selector as unknown as InstanceFor<S>)
                : (new Database({
                    type: selector.type,
                    id: selector.id,
                    parent: selector.parent as Selector<'namespace' | 'database'>,
                    storage: this,
                  }) as InstanceFor<S>);

            // Assign the `Storage` instance to the Resource.
            resource.storage = this;

            // Add the Resource to the Index.
            this.index.add(selector, metadata);

            // Store the open Resource.
            this.open.set(selector.key, {
              resource: resource as Database,
              metadata: {
                ...metadata,
                synchronizedAt: new Date(),
              },
              connection: await this.driver.open(resolvePath(dir, 'db.sqlite'), {
                trace,
              }),
            });

            break;
          }

          case contents instanceof Selector: {
            // If the Resource to source the contents from is open, read its
            // latest contents from disk.
            if (this.open.has(contents.key)) {
              const binary = await readFile(
                resolvePath(this.dir, contents.path, 'db.sqlite'),
              );

              const dir = resolvePath(this.dir, selector.path);

              // Create the directory for the Resource.
              await mkdir(dir, { recursive: true });

              metadata = {
                key: selector.key,
                type: selector.type,
                parent: selector.parent?.key ?? null,
                size: binary.length,
                indexedAt: new Date(),
                createdAt: new Date(),
                modifiedAt: null,
              } satisfies DatabaseMetadata;

              await Promise.all([
                writeFile(resolvePath(dir, 'db.sqlite'), binary),

                writeFile(resolvePath(dir, 'metadata.json'), JSON.stringify(metadata)),

                this.client.putObject(
                  { key: `${selector.path}/db.sqlite` },
                  binaryToByteStream(binary),
                  { trace },
                ),

                this.client.putObject(
                  { key: `${selector.path}/metadata.json` },
                  binaryToByteStream(new TextEncoder().encode(JSON.stringify(metadata))),
                  { trace },
                ),
              ]);

              resource =
                selector instanceof Database
                  ? (selector as unknown as InstanceFor<S>)
                  : (new Database({
                      type: selector.type,
                      id: selector.id,
                      parent: selector.parent as Selector<'namespace' | 'database'>,
                      storage: this,
                    }) as InstanceFor<S>);

              // Assign the `Storage` instance to the Resource.
              resource.storage = this;

              // Add the Resource to the Index.
              this.index.add(selector, metadata);

              // Store the open Resource.
              this.open.set(selector.key, {
                resource: resource as Database,
                metadata: {
                  ...metadata,
                  synchronizedAt: new Date(),
                },
                connection: await this.driver.open(resolvePath(dir, 'db.sqlite'), {
                  trace,
                }),
              });
            } else {
              // If not replicated locally, clone the source Resource onto the
              // target Resource directly in S3.

              const found = await this.index.get(contents);

              metadata = {
                key: selector.key,
                type: selector.type,
                parent: selector.parent?.key ?? null,
                size: found.size,
                indexedAt: new Date(),
                createdAt: new Date(),
                modifiedAt: null,
              } satisfies DatabaseMetadata;

              await Promise.all([
                this.client.copyObject(
                  { bucket: this.client.bucket, key: `${contents.path}/db.sqlite` },
                  { bucket: this.client.bucket, key: `${selector.path}/db.sqlite` },
                  { trace },
                ),

                this.client.copyObject(
                  {
                    bucket: this.client.bucket,
                    key: `${contents.path}/metadata.json`,
                  },
                  {
                    bucket: this.client.bucket,
                    key: `${selector.path}/metadata.json`,
                  },
                  { trace },
                ),
              ]);

              resource =
                selector instanceof Database
                  ? (selector as unknown as InstanceFor<S>)
                  : (new Database({
                      type: selector.type,
                      id: selector.id,
                      parent: selector.parent as Selector<'namespace' | 'database'>,
                      storage: this,
                    }) as InstanceFor<S>);

              // Assign the `Storage` instance to the Resource.
              resource.storage = this;

              // Add the Resource to the Index.
              this.index.add(selector, metadata);
            }

            break;
          }

          default:
            throw new Error(
              'Contents must be provided either as `ByteStream`, `Uint8Array`, or `Selector`',
            );
        }

        break;
      }

      case 'namespace': {
        const dir = resolvePath(this.dir, selector.path);

        metadata = {
          key: selector.key,
          type: selector.type,
          parent: selector.parent?.key ?? null,
          indexedAt: new Date(),
          createdAt: new Date(),
          modifiedAt: null,
        } satisfies NamespaceMetadata;

        // Create the directory for the Resource.
        await mkdir(dir, { recursive: true });

        await Promise.all([
          writeFile(resolvePath(dir, 'metadata.json'), JSON.stringify(metadata)),

          this.client.putObject(
            { key: `${selector.path}/metadata.json` },
            binaryToByteStream(new TextEncoder().encode(JSON.stringify(metadata))),
            { trace },
          ),
        ]);

        resource =
          selector instanceof Namespace
            ? (selector as unknown as InstanceFor<S>)
            : (new Namespace({
                id: selector.id,
                parent: selector.parent as Selector<'namespace'>,
                storage: this,
              }) as InstanceFor<S>);

        // Assign the `Storage` instance to the Resource.
        resource.storage = this;

        // Add the Resource to the Index.
        this.index.add(selector, metadata);

        // Store the open Resource.
        this.open.set(selector.key, {
          resource: resource as Namespace,
          metadata: {
            ...metadata,
            synchronizedAt: new Date(),
          },
          connection: null,
        });

        break;
      }
    }

    this.logger?.info('created resource', {
      module: S3Storage.name,
      resource: resource.key,
      trace: trace,
      dur: formatDuration(operation.duration),
    });

    if (emit)
      this.events?.emit(
        StorageCreateEvent.type,
        new StorageCreateEvent({
          resource: resource,
          trace,
        }),
      );

    return {
      resource: resource as InstanceFor<S>,
      metadata: metadata as MetadataFor<S>,
    };
  }

  /**
   * List all Resources.
   *
   * @param opts Options for listing the Resources.
   *
   * @returns Promise resolving an Array containing the Metadata for the
   * listed Resources.
   *
   * @throws `ResourceNotFoundError` if the parent Resource does not exist.
   *
   * @emits `StorageListEvent` when the Resources have been listed.
   */
  public async list(opts?: {
    /**
     * Selector of the parent Resource to list all child Resources of.
     *
     * @default `null`
     */
    parent?: Selector<'namespace' | 'database'> | null | undefined;

    /**
     * Trace to associate the operation with.
     *
     * @default `null`
     */
    trace?: Trace | null | undefined;

    /**
     * Whether to emit a `StorageListEvent` when the Resources have been
     * listed.
     *
     * @default `true`
     */
    emit?: boolean | null | undefined;

    /**
     * Whether to use the Index to list the Resources.
     *
     * @default `true`
     */
    index?: boolean | null | undefined;
  }): Promise<Array<DatabaseMetadata | NamespaceMetadata>> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;
    const index = opts?.index ?? true;

    const operation = new Operation({
      type: StorageListEvent.type,
      trace,
    });

    if (!this.index)
      throw new Error(
        `Index has not been initialized. Please initialize the ${S3Storage.name} instance first by invoking the '.start' method.`,
      );

    const parent = opts?.parent ?? null;

    // Check if the parent Resource exists.
    if (parent && !(await this.has(parent, { trace, emit: false })))
      throw new ResourceNotFoundError(parent);

    let res: Array<DatabaseMetadata | NamespaceMetadata> = new Array<
      DatabaseMetadata | NamespaceMetadata
    >();

    if (index) {
      res = await this.index.list({ parent });

      // Replace index data with more up to date open metadata.
      res = res.map((m) => this.open.get(m.key)?.metadata ?? m);
    } else {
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

              const key = new Selector({ type, id, parent }).key;

              // If open, prefer open metadata and skip remote fetch.
              const open = this.open.get(key);
              if (open) {
                res.push(open.metadata);
                return;
              }

              // TODO (@juriadams): Instead of `GET`ting the metadata of every
              // Resource from its metadata file, embed the metadata into the
              // object headers.
              const metadata = await this.client
                .getObject(
                  {
                    key: `${prefix}${id}/metadata.json`,
                  },
                  { trace },
                )
                .then(byteStreamToBinary)
                .then(
                  (binary) =>
                    JSON.parse(new TextDecoder().decode(binary)) as
                      | NamespaceMetadata
                      | DatabaseMetadata,
                )
                .catch((err) => {
                  if (err instanceof ObjectNotFoundError) return null;

                  throw err;
                });

              if (!metadata) return;

              res.push(metadata);
            }),
          );
        }),
      );
    }

    this.logger?.info('listed resources', {
      module: S3Storage.name,
      trace: trace,
      dur: formatDuration(operation.duration),
      parent: parent?.key ?? null,
      results: res.length.toString(),
    });

    if (emit)
      this.events?.emit(
        StorageListEvent.type,
        new StorageListEvent({
          trace,
          parent: parent ?? null,
          results: res.length,
        }),
      );

    return res;
  }

  /**
   * Check if a specific Resource exists.
   *
   * @param selector Selector of the Resource to check.
   * @param opts Options for checking the Resource.
   *
   * @returns Promise resolving with a boolean indicating whether the Resource
   * exists.
   *
   * @emits `StorageHasEvent` when the Resource has been checked.
   */
  public async has(
    /**
     * Selector of the Resource to check.
     */
    selector: Selector,

    /**
     * Options for checking the Resource.
     */
    opts?: {
      /**
       * Optional Trace to associate the operation with.
       *
       * @default `null`
       */
      trace?: Trace | null | undefined;

      /**
       * Whether to emit a `StorageHasEvent` when the Resource has been
       * checked.
       *
       * @default `true`
       */
      emit?: boolean | null | undefined;
    },
  ): Promise<boolean> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: StorageHasEvent.type,
      trace,
    });

    if (!this.index)
      throw new Error(
        `Index has not been initialized. Please initialize the ${S3Storage.name} instance first by invoking the '.start' method.`,
      );

    const exists =
      this.open.has(selector.key) ||
      (await this.index
        .get(selector)
        .then(() => true)
        .catch((err) => {
          if (err instanceof ResourceNotFoundError) return false;

          throw err;
        }));

    this.logger?.info('checked resource', {
      module: S3Storage.name,
      resource: selector.key,
      trace: trace,
      dur: formatDuration(operation.duration),
    });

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

  /**
   * Get a specific Resource.
   *
   * @param selector Selector of the Resource to get.
   *
   * @param opts Options for getting the Resource.
   *
   * @returns Promise resolving with the requested Resource and its metadata.
   *
   * @throws `ResourceNotFoundError` if the Resource was not found.
   *
   * @emits `StorageGetEvent` when the Resource has been retrieved.
   */
  public async get<const S extends Selector>(
    /**
     * Selector of the Resource to get.
     */
    selector: Selector,

    /**
     * Options for getting the Resource.
     */
    opts?: {
      /**
       * Trace to associate the operation with.
       *
       * @default `null`
       */
      trace?: Trace | null | undefined;

      /**
       * Whether to emit a `StorageGetEvent` when the Resource has been
       * retrieved.
       *
       * @default `true`
       */
      emit?: boolean | null | undefined;
    },
  ): Promise<{
    resource: InstanceFor<S>;
    metadata: MetadataFor<S>;
  }> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: StorageGetEvent.type,
      trace,
    });

    if (!this.index)
      throw new Error(
        `Index has not been initialized. Please initialize the ${S3Storage.name} instance first by invoking the '.start' method.`,
      );

    // If the Resource is open, return it.
    const open = this.open.get(selector.key);
    if (open) {
      return {
        resource: open.resource as InstanceFor<S>,
        metadata: open.metadata as unknown as MetadataFor<S>,
      };
    }

    const metadata = await this.index.get(selector);

    const dir = resolvePath(this.dir, selector.path);

    let res: InstanceFor<S> | null = null;

    switch (selector.type) {
      case 'database':
      case 'snapshot':
      case 'branch': {
        const [contentsStream, metadataStream] = await Promise.all([
          this.client
            .getObject({ key: `${selector.path}/db.sqlite` }, { trace })
            .catch((err) => {
              if (err instanceof ObjectNotFoundError)
                throw new ResourceNotFoundError(selector);

              throw err;
            }),

          this.client
            .getObject({ key: `${selector.path}/metadata.json` }, { trace })
            .catch((err) => {
              if (err instanceof ObjectNotFoundError)
                throw new ResourceNotFoundError(selector);

              throw err;
            }),
        ]);

        // Create the directory for the Resource.
        await mkdir(dir, { recursive: true });

        // Create the Resource on the local file system.
        await Promise.all([
          writeFile(resolvePath(dir, 'db.sqlite'), new Uint8Array()).then(() => {
            const writer = createWriteStream(resolvePath(dir, 'db.sqlite'));

            return pipeline(
              Readable.fromWeb(contentsStream.stream as unknown as WebReadableStream),
              writer,
            );
          }),
          writeFile(resolvePath(dir, 'metadata.json'), new Uint8Array()).then(() => {
            const writer = createWriteStream(resolvePath(dir, 'metadata.json'));

            return pipeline(
              Readable.fromWeb(metadataStream.stream as unknown as WebReadableStream),
              writer,
            );
          }),
        ]);

        res =
          selector instanceof Database
            ? (selector as unknown as InstanceFor<S>)
            : (new Database({
                type: selector.type,
                id: selector.id,
                parent: selector.parent as Selector<'namespace' | 'database'>,
                storage: this,
              }) as InstanceFor<S>);

        // Assign the `Storage` instance to the Resource.
        res.storage = this;

        // Store the open Resource.
        this.open.set(selector.key, {
          resource: res as Database,
          metadata: {
            ...metadata,
            synchronizedAt: null,
          },
          connection: await this.driver.open(resolvePath(dir, 'db.sqlite'), { trace }),
        });

        break;
      }

      case 'namespace': {
        const metadataStream = await this.client
          .getObject({ key: `${selector.path}/metadata.json` }, { trace })
          .catch((err) => {
            if (err instanceof ObjectNotFoundError)
              throw new ResourceNotFoundError(selector);

            throw err;
          });

        // Create the directory for the Resource.
        await mkdir(dir, { recursive: true });

        // Create the Resource on the local file system.
        await writeFile(resolvePath(dir, 'metadata.json'), new Uint8Array()).then(() => {
          const writer = createWriteStream(resolvePath(dir, 'metadata.json'));

          return pipeline(
            Readable.fromWeb(metadataStream.stream as unknown as WebReadableStream),
            writer,
          );
        });

        res =
          selector instanceof Namespace
            ? (selector as unknown as InstanceFor<S>)
            : (new Namespace({
                id: selector.id,
                parent: selector.parent as Selector<'namespace'>,
                storage: this,
              }) as InstanceFor<S>);

        // Assign the `Storage` instance to the Resource.
        res.storage = this;

        // Store the open Resource.
        this.open.set(selector.key, {
          resource: res as Namespace,
          metadata: {
            ...metadata,
            synchronizedAt: null,
          },
          connection: null,
        });

        break;
      }
    }

    this.logger?.info('retrieved resource', {
      module: S3Storage.name,
      resource: res.key,
      trace: trace,
      dur: formatDuration(operation.duration),
    });

    if (emit)
      this.events?.emit(
        StorageGetEvent.type,
        new StorageGetEvent({
          resource: res,
          trace,
        }),
      );

    return {
      resource: res as InstanceFor<S>,
      metadata: metadata as MetadataFor<S>,
    };
  }

  /**
   * Retrieve the metadata of a specific Resource.
   *
   * @param selector Selector of the Resource to retrieve the metadata of.
   * @param opts Options for retrieving the metadata of the Resource.
   *
   * @returns Promise resolving with the metadata of the Resource.
   *
   * @throws `ResourceNotFoundError` if the Resource was not found.
   *
   * @emits `ResourceGetMetadataEvent` when the metadata of the Resource has
   * been retrieved.
   */
  public async getMetadata<const S extends Selector>(
    /**
     * Selector of the Resource to retrieve the metadata of.
     */
    selector: S,

    /**
     * Options for retrieving the metadata of the Resource.
     */
    opts?: {
      /**
       * Trace to associate the operation with.
       *
       * @default `null`
       */
      trace?: Trace | null | undefined;

      /**
       * Whether to emit a `ResourceGetMetadataEvent` when the metadata of the
       * Resource has been retrieved.
       *
       * @default `true`
       */
      emit?: boolean | null | undefined;
    },
  ): Promise<MetadataFor<S>> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: ResourceGetMetadataEvent.type,
      trace,
    });

    if (!this.index)
      throw new Error(
        `Index has not been initialized. Please initialize the ${S3Storage.name} instance first by invoking the '.start' method.`,
      );

    const metadata = await this.index.get(selector);

    this.logger?.info('retrieved resource metadata', {
      module: S3Storage.name,
      resource: selector.key,
      trace: trace,
      dur: formatDuration(operation.duration),
    });

    if (emit)
      this.events?.emit(
        ResourceGetMetadataEvent.type,
        new ResourceGetMetadataEvent({
          resource: selector,
          trace,
        }),
      );

    return metadata as MetadataFor<S>;
  }

  /**
   * Get the contents of a specific Resource.
   *
   * @param selector Selector of the Resource to get the contents of.
   * @param opts Options for getting the contents of the Resource.
   *
   * @returns Promise resolving with the contents of the Resource.
   *
   * @throws `ResourceNotFoundError` if the Resource was not found.
   *
   * @emits `ResourceGetContentsEvent` when the contents of the Resource have been retrieved.
   */
  public async getContents(
    /**
     * Selector of the Resource to get the contents of.
     */
    selector: Selector<'database' | 'snapshot' | 'branch'>,

    /**
     * Options for getting the contents of the Resource.
     */
    opts?: {
      /**
       * Trace to associate the operation with.
       *
       * @default `null`
       */
      trace?: Trace | null | undefined;

      /**
       * Whether to emit a `ResourceGetContentsEvent` when the contents of the
       * Resource have been retrieved.
       *
       * @default `true`
       */
      emit?: boolean | null | undefined;
    },
  ): Promise<{
    contents: ByteStream;
    metadata: DatabaseMetadata;
  }> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: ResourceGetContentsEvent.type,
      trace,
    });

    if (!this.index)
      throw new Error(
        `Index has not been initialized. Please initialize the ${S3Storage.name} instance first by invoking the '.start' method.`,
      );

    const metadata = await this.index.get(selector);

    const open = this.open.get(selector.key);

    if (open) {
      // TODO (@juriadams): Properly implement this together with
      // SQLite's Backup API.

      // // Create a new temporary Connection for the Resource.
      // const tmpDb = new DatabaseSync(
      //   `${resolve(this.dir, selector.path, 'db.sqlite')}?mode=ro`,
      // );

      // const tmpFile = resolve(
      //   this.dir,
      //   selector.path,
      //   `db-${crypto.randomUUID()}.sqlite.tmp`,
      // );

      // tmpDb.exec('PRAGMA busy_timeout = 3000;');
      // tmpDb.exec('BEGIN TRANSACTION;');

      // // Clone the Resource contents to a temporary file.
      // await backup(tmpDb, tmpFile);

      // tmpDb.exec('COMMIT;');

      // const stats = await stat(tmpFile);

      // const contents = new ByteStream(
      //   Readable.toWeb(
      //     createReadStream(tmpFile),
      //   ) as unknown as ReadableStream<Uint8Array>,
      //   {
      //     length: stats.size,
      //   },
      // );

      const contents = await open.connection!.getContents();

      this.logger?.info('retrieved resource contents', {
        module: S3Storage.name,
        resource: selector.key,
        trace: trace,
        dur: formatDuration(operation.duration),
        size: contents.length.toString(),
      });

      if (emit)
        this.events?.emit(
          ResourceGetContentsEvent.type,
          new ResourceGetContentsEvent({ resource: selector, trace }),
        );

      return {
        contents,
        metadata: open.metadata as DatabaseMetadata,
      };
    }

    const contents = await this.client.getObject(
      { key: `${selector.path}/db.sqlite` },
      { trace },
    );

    this.logger?.info('retrieved resource contents', {
      module: S3Storage.name,
      resource: selector.key,
      trace: trace,
      dur: formatDuration(operation.duration),
      size: contents.length.toString(),
    });

    if (emit)
      this.events?.emit(
        ResourceGetContentsEvent.type,
        new ResourceGetContentsEvent({ resource: selector, trace }),
      );

    return { contents, metadata };
  }

  /**
   * Set the contents of a specific Resource.
   *
   * @param selector Selector of the Resource to set the contents of.
   * @param source Contents to set.
   * @param opts Options for setting the contents of the Resource.
   *
   * @returns Promise resolving when the contents of the Resource have been set.
   *
   * @throws `ResourceNotFoundError` if the Resource was not found.
   *
   * @emits `ResourceSetContentsEvent` when the contents of the Resource have been set.
   */
  public async setContents(
    /**
     * Selector of the Resource to set the contents of.
     */
    selector: Selector<'database' | 'snapshot' | 'branch'>,

    /**
     * Contents to set.
     */
    source: ByteStream | Uint8Array | Selector<'database' | 'snapshot' | 'branch'>,

    /**
     * Options for setting the contents of the Resource.
     */
    opts?: {
      /**
       * Trace to associate the operation with.
       *
       * @default `null`
       */
      trace?: Trace | null | undefined;

      /**
       * Whether to emit a `ResourceSetContentsEvent` when the contents of the
       * Resource have been set.
       *
       * @default `true`
       */
      emit?: boolean | null | undefined;
    },
  ): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: ResourceSetContentsEvent.type,
      trace,
    });

    if (!this.index)
      throw new Error(
        `Index has not been initialized. Please initialize the ${S3Storage.name} instance first by invoking the '.start' method.`,
      );

    // Ensure the Resource exists.
    await this.index.get(selector);

    const open = this.open.get(selector.key);

    // If the Resource is open, close the current connection.
    if (open) {
      await open.connection?.close();
      open.connection = null;
    }

    switch (true) {
      case source instanceof ByteStream:
      case source instanceof Uint8Array: {
        const stream = source instanceof ByteStream ? source : binaryToByteStream(source);

        if (open) {
          const [contentsCacheStream, contentsS3Stream] = splitStream(stream);
          const metadata = open.metadata as DatabaseMetadata;

          metadata.modifiedAt = new Date();
          metadata.size = stream.length;

          // Write thte contents and metadata to disk and to S3.
          await Promise.all([
            // Write contents to disk.
            writeFile(
              resolvePath(this.dir, selector.path, 'db.sqlite'),
              new Uint8Array(),
            ).then(() => {
              const writer = createWriteStream(
                resolvePath(this.dir, selector.path, 'db.sqlite'),
              );

              return pipeline(
                Readable.fromWeb(
                  contentsCacheStream.stream as unknown as WebReadableStream,
                ),
                writer,
              );
            }),

            // Write metadata to disk.
            writeFile(
              resolvePath(this.dir, selector.path, 'metadata.json'),
              JSON.stringify(metadata),
            ),

            // Write contents to S3.
            this.client.putObject(
              { key: `${selector.path}/db.sqlite` },
              contentsS3Stream,
              {
                trace,
              },
            ),

            // Write metadata to S3.
            this.client.putObject(
              { key: `${selector.path}/metadata.json` },
              binaryToByteStream(new TextEncoder().encode(JSON.stringify(metadata))),
              {
                trace,
              },
            ),
          ]);

          // Update the metadata in the Index.
          this.index?.update(selector, metadata);

          // Schedule synchronization of the Resource.
          this.scheduleResource(selector, { trace });
        } else {
          const metadata = await this.index.get(selector);

          metadata.modifiedAt = new Date();
          metadata.size = stream.length;

          // Write contents and metadata to S3.
          await Promise.all([
            // Write contents to S3.
            this.client.putObject({ key: `${selector.path}/db.sqlite` }, stream, {
              trace,
            }),

            // Write metadata to S3.
            this.client.putObject(
              { key: `${selector.path}/metadata.json` },
              binaryToByteStream(new TextEncoder().encode(JSON.stringify(metadata))),
              {
                trace,
              },
            ),
          ]);

          // Update the metadata in the Index.
          this.index?.update(selector, metadata);
        }

        break;
      }

      case source instanceof Selector: {
        // Ensure the source Resource exists.
        await this.index.get(source);

        // If the Resource to source the contents from is open, read its latest
        // contents from disk.
        if (this.open.has(source.key)) {
          const { contents } = await this.getContents(source, {
            trace,
            emit: false,
          });

          if (open) {
            const [contentsCacheStream, contentsS3Stream] = splitStream(contents);
            const metadata = open.metadata as DatabaseMetadata;

            metadata.modifiedAt = new Date();
            metadata.size = contents.length;

            // Write the contents and metadata to S3.
            await Promise.all([
              // Write contents to disk.
              writeFile(
                resolvePath(this.dir, selector.path, 'db.sqlite'),
                new Uint8Array(),
              ).then(() => {
                const writer = createWriteStream(
                  resolvePath(this.dir, selector.path, 'db.sqlite'),
                );

                return pipeline(
                  Readable.fromWeb(
                    contentsCacheStream.stream as unknown as WebReadableStream,
                  ),
                  writer,
                );
              }),

              // Write metadata to disk.
              writeFile(
                resolvePath(this.dir, selector.path, 'metadata.json'),
                JSON.stringify(metadata),
              ),

              // Write contents to S3.
              this.client.putObject(
                { key: `${selector.path}/db.sqlite` },
                contentsS3Stream,
                {
                  trace,
                },
              ),

              // Write metadata to S3.
              this.client.putObject(
                { key: `${selector.path}/metadata.json` },
                binaryToByteStream(new TextEncoder().encode(JSON.stringify(metadata))),
                {
                  trace,
                },
              ),
            ]);

            // Update the metadata in the Index.
            this.index?.update(selector, metadata);

            // Schedule synchronization of the Resource.
            this.scheduleResource(selector, { trace });
          } else {
            const metadata = await this.index.get(selector);

            metadata.modifiedAt = new Date();
            metadata.size = contents.length;

            // Write contents and metadata to S3.
            await Promise.all([
              // Write contents to S3.
              this.client.putObject({ key: `${selector.path}/db.sqlite` }, contents, {
                trace,
              }),

              // Write metadata to S3.
              this.client.putObject(
                { key: `${selector.path}/metadata.json` },
                binaryToByteStream(new TextEncoder().encode(JSON.stringify(metadata))),
                {
                  trace,
                },
              ),
            ]);

            // Update the metadata in the Index.
            this.index?.update(selector, metadata);
          }
        } else {
          if (open) {
            // Remove replicated state from disk.
            await rm(resolvePath(this.dir, selector.path, 'db.sqlite'));

            // Copy the contents on S3.
            await this.client.copyObject(
              { key: `${source.path}/db.sqlite` },
              { key: `${selector.path}/db.sqlite` },
              { trace },
            );

            // Clone the updated contents from S3.
            const contents = await this.client.getObject(
              { key: `${selector.path}/db.sqlite` },
              { trace },
            );

            // Write the contents to disk.
            await writeFile(
              resolvePath(this.dir, selector.path, 'db.sqlite'),
              new Uint8Array(),
            ).then(() => {
              const writer = createWriteStream(
                resolvePath(this.dir, selector.path, 'db.sqlite'),
              );

              return pipeline(
                Readable.fromWeb(contents.stream as unknown as WebReadableStream),
                writer,
              );
            });

            const metadata = open.metadata as DatabaseMetadata;

            metadata.modifiedAt = new Date();
            metadata.size = contents.length;

            // Writ the updated metadata to disk and S3.
            await Promise.all([
              // Write the updated metadata to disk.
              writeFile(
                resolvePath(this.dir, selector.path, 'metadata.json'),
                JSON.stringify(metadata),
              ),

              // Write the updated metadata to S3.
              this.client.putObject(
                { key: `${selector.path}/metadata.json` },
                binaryToByteStream(new TextEncoder().encode(JSON.stringify(metadata))),
                { trace },
              ),
            ]);

            // Update the metadata in the Index.
            this.index?.update(selector, metadata);

            // Schedule synchronization of the Resource.
            this.scheduleResource(selector, { trace });
          } else {
            // Copy the contents on S3.
            await this.client.copyObject(
              { key: `${source.path}/db.sqlite` },
              { key: `${selector.path}/db.sqlite` },
              { trace },
            );

            const metadata = await this.index.get(selector);
            const sourceMetadata = await this.index.get(source);

            metadata.modifiedAt = new Date();
            metadata.size = sourceMetadata.size;

            // Write the updated metadata to S3.
            await this.client.putObject(
              { key: `${selector.path}/metadata.json` },
              binaryToByteStream(new TextEncoder().encode(JSON.stringify(metadata))),
              {
                trace,
              },
            );

            // Update the metadata in the Index.
            this.index?.update(selector, metadata);
          }
        }

        break;
      }

      default:
        throw new Error(
          'Contents must be provided either as `ByteStream`, `Uint8Array` or `Selector`',
        );
    }

    // If the Resource is open, open a new Connection.
    if (open) {
      await open.connection?.close();

      open.connection = await this.driver.open(
        resolvePath(this.dir, selector.path, 'db.sqlite'),
        {
          trace,
        },
      );
    }

    this.logger?.info('updated resource contents', {
      module: S3Storage.name,
      resource: selector.key,
      trace: trace,
      dur: formatDuration(operation.duration),
    });

    if (emit)
      this.events?.emit(
        ResourceSetContentsEvent.type,
        new ResourceSetContentsEvent({ resource: selector, trace }),
      );
  }

  /**
   * Apply a Transaction to a specific Resource.
   *
   * @param selector Selector of the Resource to apply the Transaction to.
   * @param transaction Transaction to apply.
   * @param opts Options for applying the Transaction.
   *
   * @returns Promise resolving with the results of the Transaction.
   *
   * @throws `ResourceNotFoundError` if the Resource was not found.
   *
   * @emits `ResourceTransactionEvent` when the Transaction has been applied.
   * @returns
   */
  public async query<
    T extends ReadonlyArray<RowObject | RowValues> = ReadonlyArray<RowObject | RowValues>,
  >(
    /**
     * Selector of the Resource to apply the Transaction to.
     */
    selector: Selector<'database' | 'snapshot' | 'branch'>,

    /**
     * Transaction to apply.
     */
    transaction: Transaction,

    /**
     * Options for applying the Transaction.
     */
    opts?: {
      /**
       * Trace to associate the operation with.
       *
       * @default `null`
       */
      trace?: Trace | null | undefined;

      /**
       * Whether to emit a `ResourceTransactionEvent` when the Transaction
       * has been applied.
       *
       * @default `true`
       */
      emit?: boolean | null | undefined;
    },
  ): Promise<TransactionResult<T>> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: ResourceTransactionEvent.type,
      trace,
    });

    if (!this.index)
      throw new Error(
        `Index has not been initialized. Please initialize the ${S3Storage.name} instance first by invoking the '.start' method.`,
      );

    // Ensure the Resource is available locally and ready to accept queries.
    await this.get(selector, { trace, emit: false });
    const open = this.open.get(selector.key)!;

    // Apply the transaction to the open Resource.
    const res = await open.connection!.query<T>(transaction, {
      trace,
    });

    // If the Transaction modified the Resource, update its metadata and schedule
    // it for synchronization.
    if (transaction.statements.some(isWrite)) {
      // Update the `modifiedAt` timestamp.
      open.metadata.modifiedAt = new Date();

      // Update the `size` of the Resource.
      (open.metadata as DatabaseMetadata).size = await open.connection!.getSize();

      // If not already scheduled, schedule the Resource for synchronization.
      if (!this.scheduled.has(selector.key)) this.scheduleResource(selector, { trace });
    }

    this.logger?.info('applied transaction', {
      module: S3Storage.name,
      resource: selector.key,
      trace: trace,
      dur: formatDuration(operation.duration),
    });

    if (emit)
      this.events?.emit(
        ResourceTransactionEvent.type,
        new ResourceTransactionEvent({ resource: selector, transaction, trace }),
      );

    return res;
  }

  /**
   * Free up locally replicate state for a specific Resource.
   *
   * @param selector Selector of the Resource to free up locally replicate state for.
   * @param opts Options for freeing up locally replicate state for the Resource.
   *
   * @returns Promise resolving when the locally replicate state for the Resource has been freed.
   *
   * @throws `ResourceNotFoundError` if the Resource was not found.
   *
   * @emits `StorageFreeEvent` when the locally replicate state for the Resource has been freed.
   */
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

    if (!this.index)
      throw new Error(
        `Index has not been initialized. Please initialize the ${S3Storage.name} instance first by invoking the '.start' method.`,
      );

    // Ensure the Resource exists.
    await this.index.get(selector);

    // Check if the Resource is open.
    const open = this.open.get(selector.key);

    if (open) {
      // Synchronize the Resource with S3.
      await this.synchronizeResource(selector, { force: true, trace });

      // Close the open Connection and remove open state.
      await open.connection?.close();
      this.open.delete(selector.key);

      // Delete locally replicated files.
      await Promise.all([
        selector.type === 'namespace'
          ? Promise.resolve()
          : rm(resolvePath(this.dir, selector.path, 'db.sqlite')),

        rm(resolvePath(this.dir, selector.path, 'metadata.json')),
      ]);
    }

    this.logger?.info('freed resource', {
      module: S3Storage.name,
      resource: selector.key,
      trace: trace,
      dur: formatDuration(operation.duration),
    });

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

  /**
   * Delete a specific Resource.
   *
   * This will also cause all children Resources to be deleted!
   *
   * All files associated with the Resource and its children will be deleted both
   * locally and in S3.
   *
   * @param selector Selector of the Resource to delete.
   * @param opts Options for deleting the Resource.
   *
   * @returns Promise resolving when the Resource and its children have
   * been deleted.
   *
   * @throws `ResourceNotFoundError` if the Resource to delete was not found.
   *
   * @emits `StorageDeleteEvent` when the Resource and its children have been
   * deleted.
   */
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

    if (!this.index)
      throw new Error(
        `Index has not been initialized. Please initialize the ${S3Storage.name} instance first by invoking the '.start' method.`,
      );

    // Ensure the Resource exists.
    await this.index.get(selector);

    // List all children Resources.
    const children = await this.index.list({
      parent: selector as Selector<'namespace' | 'database'>,
    });

    // Recursively delete all children Resources first.
    // We explicitly first delete the children befre deleting the target
    // Resource so that in case of a process restart, the children will not
    // be left orphaned. Instead, they shall be deleted inside of a separate
    // deletion operation.
    await Promise.all(
      children
        .map(({ key }) => new Selector(key))
        .map((selector) => this.delete(selector, { trace, emit: false })),
    );

    const open = this.open.get(selector.key);

    // If the Resource is open, delete its locally replicated files.
    if (open) {
      await open.connection?.close();
      this.open.delete(selector.key);

      await Promise.all([
        selector.type === 'namespace'
          ? Promise.resolve()
          : rm(resolvePath(this.dir, selector.path, 'db.sqlite')),

        rm(resolvePath(this.dir, selector.path, 'metadata.json')),
      ]);
    }

    // Delete the Resource in S3.
    await Promise.all([
      selector.type === 'namespace'
        ? Promise.resolve()
        : this.client.deleteObject({ key: `${selector.path}/db.sqlite` }, { trace }),

      this.client.deleteObject({ key: `${selector.path}/metadata.json` }, { trace }),
    ]);

    // Delete the Resource in the Index.
    await this.index.remove(selector);

    this.logger?.info('deleted resource', {
      module: S3Storage.name,
      resource: selector.key,
      trace: trace,
      dur: formatDuration(operation.duration),
    });

    if (emit)
      this.events?.emit(
        StorageDeleteEvent.type,
        new StorageDeleteEvent({ resource: selector, trace }),
      );
  }
}
