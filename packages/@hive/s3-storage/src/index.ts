import { createWriteStream } from 'node:fs';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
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
  ResourceGetSizeEvent,
  ResourceSetContentsEvent,
  ResourceSetMetadataEvent,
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
import type { Logger } from '@hive/sdk/logger';
import { Namespace, type NamespaceMetadata } from '@hive/sdk/namespace';
import { Operation, type Trace } from '@hive/sdk/operation';
import {
  type InstanceFor,
  type MetadataFor,
  type ReturnedMetadataFor,
  Selector,
} from '@hive/sdk/selector';
import { SQLITE_FIXTURE } from '@hive/sdk/sqlite';
import { Storage } from '@hive/sdk/storage';
import {
  isWrite,
  type RowObject,
  type RowValues,
  type Transaction,
  type TransactionResult,
} from '@hive/sdk/transaction';
import { ByteStream, binaryToByteStream, splitStream } from '@hive/streams';
import { ObjectNotFoundError, S3Client, type S3ClientConfig } from '@/s3-client';

// TODO: Add internal `pending` state for various operations.
// TODO: Properly implement `modifiedAt` tracking of Resources.
// TODO: Properly test synchronization of Resources.

interface IndexRow {
  id: string;
  key: string;
  type: Selector['type'];
  path: string;
  parent: string | null;
  size: number | null;
  indexed_at: number;
  created_at: number | null;
  updated_at: number | null;
}

export interface IndexEntry {
  id: string;
  key: string;
  type: Selector['type'];
  path: string;
  parent: string | null;
  size: number | null;
  indexedAt: Date;
  createdAt: Date | null;
  updatedAt: Date | null;
}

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

  private index: Connection | null = null;

  /**
   * Set keeping track of all Resources that are currently cached locally.
   */
  public readonly cache = new Map<
    Selector['key'],
    {
      resource: Namespace | Database | Database<'branch'> | Database<'snapshot'>;
      connection: Connection | null;
      modifiedAt: Date | null;
    }
  >();

  constructor(config: S3StorageConfig) {
    super();

    this.dir = config.dir;
    this.driver = config.driver;
    this.logger = config.logger ?? null;
    this.events = config.events ?? null;
    this.syncInterval = config.syncInterval ?? 5_000;
    this.onError = config.onError ?? null;

    this.client = new S3Client({
      logger: this.logger,
      ...config.s3,
    });

    /**
     * Internal timer which periodically checks which managed Binding instances
     * have unsynchronized modifications older than the configured synchronization
     * interval and synchronizes them.
     */
    setInterval(() => this.synchronizeResources(), this.syncInterval);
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

    if (!force) {
      // If the Resource is not currently managed, skip.
      const state = this.cache.get(selector.key);
      if (!state) return;

      // Check whether the Resource has been modified since the last synchronization.
      const modified =
        state.modifiedAt && Date.now() - state.modifiedAt.getTime() >= this.syncInterval;

      if (!modified) return;
    }

    const cached = this.cache.get(selector.key);

    // If the Resource is not cached, skip.
    if (!cached) return;

    switch (selector.type) {
      case 'database':
      case 'snapshot':
      case 'branch': {
        const [contents, metadata] = await Promise.all([
          readFile(resolve(this.dir, selector.path, 'db.sqlite')).then((contents) =>
            binaryToByteStream(new Uint8Array(contents)),
          ),

          readFile(resolve(this.dir, selector.path, 'metadata.json')).then((contents) =>
            binaryToByteStream(new Uint8Array(contents)),
          ),
        ]);

        await Promise.all([
          this.client.putObject({ key: `${selector.path}/db.sqlite` }, contents, {
            trace,
          }),

          this.client.putObject({ key: `${selector.path}/metadata.json` }, metadata, {
            trace,
          }),
        ]);

        break;
      }

      case 'namespace': {
        const metadata = await readFile(
          resolve(this.dir, selector.path, 'metadata.json'),
          'utf-8',
        ).then((res) => JSON.parse(res) as NamespaceMetadata);

        await this.client.putObject(
          { key: `${selector.path}/metadata.json` },
          binaryToByteStream(new TextEncoder().encode(JSON.stringify(metadata))),
          {
            trace,
          },
        );

        break;
      }
    }

    // Update the Resource state in the cache.
    this.cache.set(selector.key, {
      resource: cached.resource,
      connection: cached.connection,
      modifiedAt: null,
    });

    this.logger?.info('persisted resource state in s3', {
      module: S3Storage.name,
      resource: selector.key,
      trace: trace,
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
      this.cache.values().map(({ resource }) =>
        this.synchronizeResource(resource, { force, trace }).catch((err) => {
          const error = err instanceof Error ? err : new Error(String(err));

          this.logger?.error(`error persisting resource state in s3 (${error.message})`, {
            module: S3Storage.name,
            resource: resource.key,
            trace: trace,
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
   * Refresh the Index by crawling the entire tree of Resources that are
   * persisted in S3.
   *
   * @param opts Options for refreshing the Index.
   *
   * @returns Promise resolving when the Index has been refreshed.
   */
  public async refreshIndex(opts?: {
    /**
     * Trace to associate the operation with.
     *
     * @default `null`
     */
    trace?: Trace | null | undefined;

    /**
     * Whether to emit an event when the Index has been refreshed.
     *
     * @default `true`
     */
    emit?: boolean | null | undefined;

    /**
     * Parent Resource to start indexing at.
     *
     * @default `null`
     */
    parent?: Selector<'namespace' | 'database'> | null | undefined;
  }): Promise<void> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const parent = opts?.parent ?? null;

    const operation = new Operation({
      trace,
    });

    if (!this.index) this.index = await this.driver.open(SQLITE_FIXTURE);

    const run = crypto.randomUUID().replace(/-/g, '');

    // Create a new temporary table.
    await this.index.query({
      mode: 'DEFERRED',
      statements: [
        {
          sql: `
            CREATE TABLE IF NOT EXISTS resources_${run} (
              id TEXT PRIMARY KEY,
              key TEXT NOT NULL,
              type TEXT NOT NULL,
              path TEXT NOT NULL,
              parent TEXT,
              size INTEGER,
              indexed_at INTEGER NOT NULL,
              created_at INTEGER,
              updated_at INTEGER
            );`,
          params: null,
          method: 'all',
        },
      ],
    });

    /**
     * Helper function to recursively index the children of a Resource.
     *
     * @param parent Parent Resource to index the children of. If `null`,
     * indexing will begin at the root level.
     */
    const indexChildren = async (parent: Selector<'namespace' | 'database'> | null) => {
      const children = await this.list({
        parent,
        trace,
        emit: false,
        // Ensure Resources are listed directly from S3.
        index: false,
      });

      // Insert the Resources into the index.
      await this.index!.query({
        mode: 'DEFERRED',
        statements: children.map((child) => ({
          sql: `INSERT INTO resources_${run} (id, key, type, path, parent, size, indexed_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
          params: [
            child.id,
            child.key,
            child.type,
            child.path,
            parent?.key ?? null,
            child.type === 'namespace' ? null : 0,
            Date.now(),
            null,
            null,
          ],
          method: 'all',
        })),
      });

      // For every Resource, index its children.
      await Promise.all(
        children.map((child) =>
          child.type === 'namespace' || child.type === 'database'
            ? indexChildren(child as Selector<'namespace' | 'database'>)
            : Promise.resolve(),
        ),
      );
    };

    // Begin recursively indexing the children of the parent Resource.
    await indexChildren(parent);

    // Replace the existing 'resources' table with the new one.
    await this.index!.query({
      mode: 'DEFERRED',
      statements: [
        {
          sql: 'DROP TABLE IF EXISTS resources;',
          params: [],
          method: 'all',
        },
        {
          sql: 'DROP INDEX IF EXISTS idx_resources_key;',
          params: [],
          method: 'all',
        },
        {
          sql: 'DROP INDEX IF EXISTS idx_resources_parent;',
          params: [],
          method: 'all',
        },
        {
          sql: `ALTER TABLE resources_${run} RENAME TO resources;`,
          params: [],
          method: 'all',
        },
        {
          sql: 'CREATE INDEX IF NOT EXISTS idx_resources_key ON resources (key);',
          params: [],
          method: 'all',
        },
        {
          sql: 'CREATE INDEX IF NOT EXISTS idx_resources_parent ON resources (parent);',
          params: [],
          method: 'all',
        },
      ],
    });

    this.logger?.info('refreshed index', {
      module: S3Storage.name,
      trace: trace,
      dur: formatDuration(operation.duration),
    });

    // Synchronize the updated Index with S3.
    await this.synchronizeIndex({ trace, emit: opts?.emit });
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
    // const _emit = opts?.emit ?? true;

    const operation = new Operation({
      trace,
    });

    // Return early if there is no Index to synchronize.
    if (!this.index) return;

    await this.client.putObject(
      { key: '.index.sqlite' },
      await this.index.getContents(),
      {
        trace,
      },
    );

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
    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: StorageStartEvent.type,
      trace,
    });

    // Create the local directory.
    await mkdir(this.dir, { recursive: true });

    await this.refreshIndex({ trace, emit: false });

    // If the Index has not been initialized, initialize it.
    // if (!this.index) {
    //   const operation = new Operation({
    //     trace,
    //   });

    //   // Create a new in-memory SQLite Database to use as the Index.
    //   this.index = await this.driver.open(':memory:');

    //   // Provision the Index.
    //   await this.index.query({
    //     mode: 'DEFERRED',
    //     statements: [
    //       {
    //         sql: `
    //           CREATE TABLE IF NOT EXISTS resources (
    //             id TEXT PRIMARY KEY,
    //             key TEXT NOT NULL,
    //             type TEXT NOT NULL,
    //             path TEXT NOT NULL,
    //             parent TEXT,
    //             size INTEGER,
    //             indexed_at INTEGER NOT NULL,
    //             created_at INTEGER,
    //             updated_at INTEGER
    //           );`,
    //         params: null,
    //         method: 'all',
    //       },
    //       {
    //         sql: 'CREATE INDEX IF NOT EXISTS idx_resources_key ON resources (key);',
    //         params: null,
    //         method: 'all',
    //       },
    //       {
    //         sql: 'CREATE INDEX IF NOT EXISTS idx_resources_parent ON resources (parent);',
    //         params: null,
    //         method: 'all',
    //       },
    //     ],
    //   });

    //   this.logger?.info('initialized in-memory index', {
    //     module: S3Storage.name,
    //     trace: trace,
    //     dur: formatDuration(operation.duration),
    //   });
    // }

    this.logger?.info('initialized storage instance', {
      module: S3Storage.name,
      trace: trace,
      dur: formatDuration(operation.duration),
    });

    if (emit) this.events?.emit(StorageStartEvent.type, new StorageStartEvent({ trace }));

    return this;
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
    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: StorageStopEvent.type,
      trace,
    });

    // Persist the Index to S3.
    await this.synchronizeIndex({ trace, emit: false });

    // Close the index.
    await this.index?.close();
    this.index = null;

    // Synchronize all pending modifications.
    await this.synchronizeResources({ trace, force: true });

    this.logger?.info('closed storage instance', {
      module: S3Storage.name,
      trace: trace,
      dur: formatDuration(operation.duration),
    });

    if (emit) this.events?.emit(StorageStopEvent.type, new StorageStopEvent({ trace }));

    return this;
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
    opts?: {
      /**
       * Optional Trace to associate the operation with.
       *
       * @default `null`
       */
      trace?: Trace | null | undefined;

      /**
       * Whether to emit a `StorageCreateEvent` when the Resource has been
       * created.
       *
       * @default `true`
       */
      emit?: boolean | null | undefined;

      /**
       * Whether to check if the parent Resource exists before creating the
       * new Resource.
       *
       * @default `true`
       */
      checkParent?: boolean | null | undefined;
    } & (S['type'] extends 'namespace'
      ? {
          /**
           * Metadata to set for the Namespace.
           *
           * @default `null`
           */
          metadata?: NamespaceMetadata | null | undefined;
        }
      : {
          /**
           * Metadata to set for the Database.
           *
           * @default `null`
           */
          metadata?: Omit<DatabaseMetadata, 'size'> | null | undefined;

          /**
           * Contents to set for the Database.
           *
           * @default `null`
           */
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

    let res: InstanceFor<S>;

    switch (selector.type) {
      case 'database':
      case 'snapshot':
      case 'branch': {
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
          (opts?.metadata as Omit<DatabaseMetadata, 'size'> | null | undefined) ?? {};

        switch (true) {
          case contents instanceof ByteStream: {
            const [contentsCacheStream, contentsS3Stream] = splitStream(contents);

            const [metadataCacheStream, metadataS3Stream] = splitStream(
              binaryToByteStream(new TextEncoder().encode(JSON.stringify(metadata))),
            );

            const dir = resolve(this.dir, selector.path);

            const size = contents.length;

            // Create the directory for the Resource.
            await mkdir(dir, { recursive: true });

            // Create the Resource in the local cache and in S3.
            await Promise.all([
              writeFile(resolve(dir, 'db.sqlite'), new Uint8Array()).then(() => {
                const writer = createWriteStream(resolve(dir, 'db.sqlite'));

                return pipeline(
                  Readable.fromWeb(
                    contentsCacheStream.stream as unknown as WebReadableStream,
                  ),
                  writer,
                );
              }),

              writeFile(resolve(dir, 'metadata.json'), new Uint8Array()).then(() => {
                const writer = createWriteStream(resolve(dir, 'metadata.json'));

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

            res =
              selector instanceof Database
                ? (selector as InstanceFor<S>)
                : (new Database({
                    type: selector.type,
                    id: selector.id,
                    parent: selector.parent as Selector<'namespace' | 'database'>,
                    storage: this,
                  }) as InstanceFor<S>);

            // Assign the `Storage` instance to the Resource.
            res.storage = this;

            // Add the Resource to the Index.
            await this.index.query({
              mode: 'DEFERRED',
              statements: [
                {
                  sql: 'INSERT INTO resources (id, key, type, path, parent, size, indexed_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);',
                  params: [
                    res.id,
                    res.key,
                    res.type,
                    res.path,
                    parent?.key ?? null,
                    size,
                    Date.now(),
                    Date.now(),
                    null,
                  ],
                  method: 'all',
                },
              ],
            });

            // Add the Resource to the cache.
            this.cache.set(selector.key, {
              resource: res as InstanceFor<S>,
              connection: await this.driver.open(resolve(dir, 'db.sqlite'), { trace }),
              modifiedAt: null,
            });

            break;
          }

          case contents instanceof Uint8Array: {
            const stream = binaryToByteStream(contents);

            const [contentsCacheStream, contentsS3Stream] = splitStream(stream);

            const [metadataCacheStream, metadataS3Stream] = splitStream(
              binaryToByteStream(new TextEncoder().encode(JSON.stringify(metadata))),
            );

            const dir = resolve(this.dir, selector.path);

            const size = contents.length;

            // Create the directory for the Resource.
            await mkdir(dir, { recursive: true });

            // Create the Resource in the local cache and in S3.
            await Promise.all([
              writeFile(resolve(dir, 'db.sqlite'), new Uint8Array()).then(() => {
                const writer = createWriteStream(resolve(dir, 'db.sqlite'));

                return pipeline(
                  Readable.fromWeb(
                    contentsCacheStream.stream as unknown as WebReadableStream,
                  ),
                  writer,
                );
              }),

              writeFile(resolve(dir, 'metadata.json'), new Uint8Array()).then(() => {
                const writer = createWriteStream(resolve(dir, 'metadata.json'));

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

            res =
              selector instanceof Database
                ? (selector as InstanceFor<S>)
                : (new Database({
                    type: selector.type,
                    id: selector.id,
                    parent: selector.parent as Selector<'namespace' | 'database'>,
                    storage: this,
                  }) as InstanceFor<S>);

            // Assign the `Storage` instance to the Resource.
            res.storage = this;

            // Add the Resource to the cache.
            this.cache.set(selector.key, {
              resource: res as InstanceFor<S>,
              connection: await this.driver.open(resolve(dir, 'db.sqlite'), { trace }),
              modifiedAt: null,
            });

            // Add the Resource to the Index.
            await this.index.query({
              mode: 'DEFERRED',
              statements: [
                {
                  sql: 'INSERT INTO resources (id, key, type, path, parent, size, indexed_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);',
                  params: [
                    res.id,
                    res.key,
                    res.type,
                    res.path,
                    parent?.key ?? null,
                    size,
                    Date.now(),
                    Date.now(),
                    null,
                  ],
                  method: 'all',
                },
              ],
            });

            break;
          }

          case contents instanceof Selector: {
            // If the source Resource, to inherit the contents from, is locally
            // replicated, read the locally replicated state.
            if (this.cache.has(contents.key)) {
              const binary = await readFile(
                resolve(this.dir, contents.path, 'db.sqlite'),
              );

              const metadata = await readFile(
                resolve(this.dir, contents.path, 'metadata.json'),
                'utf-8',
              ).then((res) => JSON.parse(res) as MetadataFor<S>);

              const dir = resolve(this.dir, selector.path);

              // Create the directory for the Resource.
              await mkdir(dir, { recursive: true });

              const size = binary.length;

              await Promise.all([
                writeFile(resolve(dir, 'db.sqlite'), binary),

                writeFile(resolve(dir, 'metadata.json'), JSON.stringify(metadata ?? {})),

                this.client.putObject(
                  { key: `${selector.path}/db.sqlite` },
                  binaryToByteStream(binary),
                  { trace },
                ),

                this.client.putObject(
                  { key: `${selector.path}/metadata.json` },
                  binaryToByteStream(
                    new TextEncoder().encode(JSON.stringify(metadata ?? {})),
                  ),
                  { trace },
                ),
              ]);

              res =
                selector instanceof Database
                  ? (selector as InstanceFor<S>)
                  : (new Database({
                      type: selector.type,
                      id: selector.id,
                      parent: selector.parent as Selector<'namespace' | 'database'>,
                      storage: this,
                    }) as InstanceFor<S>);

              // Assign the `Storage` instance to the Resource.
              res.storage = this;

              // Add the Resource to the cache.
              this.cache.set(selector.key, {
                resource: res as InstanceFor<S>,
                connection: await this.driver.open(resolve(dir, 'db.sqlite'), { trace }),
                modifiedAt: null,
              });

              // Add the Resource to the Index.
              await this.index.query({
                mode: 'DEFERRED',
                statements: [
                  {
                    sql: 'INSERT INTO resources (id, key, type, path, parent, size, indexed_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);',
                    params: [
                      res.id,
                      res.key,
                      res.type,
                      res.path,
                      parent?.key ?? null,
                      size,
                      Date.now(),
                      Date.now(),
                      null,
                    ],
                    method: 'all',
                  },
                ],
              });
            } else {
              // If not replicated locally, clone the source Resource onto the
              // target Resource directly in S3.

              const found = await this.index
                .query<[IndexRow]>({
                  mode: 'DEFERRED',
                  statements: [
                    {
                      sql: 'SELECT * FROM resources WHERE key = ?;',
                      params: [contents.key],
                      method: 'all',
                    },
                  ],
                })
                .then(([{ rows }]) => rows[0] ?? null);

              // Throw if the source Resource was not found.
              if (!found) throw new ResourceNotFoundError(contents);

              const size = await this.getSize(contents, { trace, emit: false });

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

              res =
                selector instanceof Database
                  ? (selector as InstanceFor<S>)
                  : (new Database({
                      type: selector.type,
                      id: selector.id,
                      parent: selector.parent as Selector<'namespace' | 'database'>,
                      storage: this,
                    }) as InstanceFor<S>);

              // Assign the `Storage` instance to the Resource.
              res.storage = this;

              // Add the Resource to the Index.
              await this.index.query({
                mode: 'DEFERRED',
                statements: [
                  {
                    sql: 'INSERT INTO resources (id, key, type, path, parent, size, indexed_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);',
                    params: [
                      res.id,
                      res.key,
                      res.type,
                      res.path,
                      parent?.key ?? null,
                      size,
                      Date.now(),
                      Date.now(),
                      null,
                    ],
                    method: 'all',
                  },
                ],
              });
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
        const metadata = (opts?.metadata as NamespaceMetadata | null | undefined) ?? {};

        const dir = resolve(this.dir, selector.path);

        // Create the directory for the Resource.
        await mkdir(dir, { recursive: true });

        await Promise.all([
          writeFile(resolve(dir, 'metadata.json'), JSON.stringify(metadata)),

          this.client.putObject(
            { key: `${selector.path}/metadata.json` },
            binaryToByteStream(new TextEncoder().encode(JSON.stringify(metadata))),
            { trace },
          ),
        ]);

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

        // Add the Resource to the cache.
        this.cache.set(selector.key, {
          resource: res as InstanceFor<S>,
          connection: null,
          modifiedAt: null,
        });

        // Add the Resource to the Index.
        await this.index.query({
          mode: 'DEFERRED',
          statements: [
            {
              sql: 'INSERT INTO resources (id, key, type, path, parent, size, indexed_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);',
              params: [
                res.id,
                res.key,
                res.type,
                res.path,
                parent?.key ?? null,
                null,
                Date.now(),
                Date.now(),
                null,
              ],
              method: 'all',
            },
          ],
        });

        break;
      }
    }

    this.logger?.info('created resource', {
      module: S3Storage.name,
      resource: res.key,
      trace: trace,
      dur: formatDuration(operation.duration),
    });

    if (emit)
      this.events?.emit(
        StorageCreateEvent.type,
        new StorageCreateEvent({
          resource: res,
          trace,
        }),
      );

    return res;
  }

  /**
   * List all Resources.
   *
   * @param opts Options for listing the Resources.
   * @returns Promise resolving with an array of Resources.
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
  }): Promise<Array<Selector>> {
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

    const resources: Array<Selector> = [];

    if (index) {
      const [{ rows: results }] = await this.index.query<[IndexRow]>({
        mode: 'DEFERRED',
        statements: [
          {
            sql: `SELECT * FROM resources WHERE parent ${parent ? '= ?' : 'IS NULL'};`,
            params: parent ? [parent.key] : [],
            method: 'all',
          },
        ],
      });

      resources.push(...results.map(({ key }) => new Selector(key)));
    } else {
      const results = Array<Selector>();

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

              // For each sub-directory, check whether it contains the
              // required files.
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

              results.push(new Selector({ type, id, parent }));
            }),
          );
        }),
      );

      const unique = Array.from(new Map(results.map((s) => [s.key, s])).values());

      resources.push(...unique);
    }

    this.logger?.info('listed resources', {
      module: S3Storage.name,
      trace: trace,
      dur: formatDuration(operation.duration),
      parent: parent?.key ?? null,
      results: resources.length.toString(),
    });

    if (emit)
      this.events?.emit(
        StorageListEvent.type,
        new StorageListEvent({
          trace,
          parent: parent ?? null,
          results: resources.length,
        }),
      );

    return resources;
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
      this.cache.has(selector.key) ||
      (await this.index
        .query<[IndexRow]>({
          mode: 'DEFERRED',
          statements: [
            {
              sql: 'SELECT * FROM resources WHERE key = ?;',
              params: [selector.key],
              method: 'all',
            },
          ],
        })
        .then(([{ rows }]) => Boolean(rows[0])));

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
   * @returns Promise resolving with the requested Resource.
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
  ): Promise<InstanceFor<S>> {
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

    // If the Resource is cached, return it.
    const cached = this.cache.get(selector.key);
    if (cached) return cached.resource as InstanceFor<S>;

    const found = await this.index
      .query<[IndexRow]>({
        mode: 'DEFERRED',
        statements: [
          {
            sql: 'SELECT * FROM resources WHERE key = ?;',
            params: [selector.key],
            method: 'all',
          },
        ],
      })
      .then(([{ rows }]) => rows[0] ?? null);

    // Throw if the Resource was not found.
    if (!found) throw new ResourceNotFoundError(selector);

    const dir = resolve(this.dir, selector.path);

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
                return binaryToByteStream(new TextEncoder().encode(JSON.stringify({})));

              throw err;
            }),
        ]);

        // Create the directory for the Resource.
        await mkdir(dir, { recursive: true });

        // Create the Resource on the local file system.
        await Promise.all([
          writeFile(resolve(dir, 'db.sqlite'), new Uint8Array()).then(() => {
            const writer = createWriteStream(resolve(dir, 'db.sqlite'));

            return pipeline(
              Readable.fromWeb(contentsStream.stream as unknown as WebReadableStream),
              writer,
            );
          }),
          writeFile(resolve(dir, 'metadata.json'), new Uint8Array()).then(() => {
            const writer = createWriteStream(resolve(dir, 'metadata.json'));

            return pipeline(
              Readable.fromWeb(metadataStream.stream as unknown as WebReadableStream),
              writer,
            );
          }),
        ]);

        res =
          selector instanceof Database
            ? (selector as InstanceFor<S>)
            : (new Database({
                type: selector.type,
                id: selector.id,
                parent: selector.parent as Selector<'namespace' | 'database'>,
                storage: this,
              }) as InstanceFor<S>);

        // Assign the `Storage` instance to the Resource.
        res.storage = this;

        // Add the Resource to the cache.
        this.cache.set(selector.key, {
          resource: res as InstanceFor<S>,
          connection: await this.driver.open(resolve(dir, 'db.sqlite'), { trace }),
          modifiedAt: null,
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
        await writeFile(resolve(dir, 'metadata.json'), new Uint8Array()).then(() => {
          const writer = createWriteStream(resolve(dir, 'metadata.json'));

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

        // Add the Resource to the cache.
        this.cache.set(selector.key, {
          resource: res as InstanceFor<S>,
          connection: null,
          modifiedAt: null,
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

    return res as InstanceFor<S>;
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
  ): Promise<ReturnedMetadataFor<S>> {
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

    const found = await this.index
      .query<[IndexRow]>({
        mode: 'DEFERRED',
        statements: [
          {
            sql: 'SELECT * FROM resources WHERE key = ?;',
            params: [selector.key],
            method: 'all',
          },
        ],
      })
      .then(([{ rows }]) => rows[0] ?? null);

    // Throw if the Resource was not found.
    if (!found) throw new ResourceNotFoundError(selector);

    // TODO: Properly store and resolve metadata from Index.
    const metadata =
      selector.type === 'namespace'
        ? {
            createdAt: found.created_at ? new Date(found.created_at) : null,
            updatedAt: found.updated_at ? new Date(found.updated_at) : null,
          }
        : {
            createdAt: found.created_at ? new Date(found.created_at) : null,
            updatedAt: found.updated_at ? new Date(found.updated_at) : null,
            size: found.size as number,
          };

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

    return metadata as ReturnedMetadataFor<S>;
  }

  /**
   * Set the metadata of a specific Resource.
   *
   * @param selector Selector of the Resource to set the metadata of.
   * @param metadata Metadata to set.
   * @param opts Options for setting the metadata of the Resource.
   *
   * @returns Promise resolving when the metadata of the Resource has been set.
   *
   * @throws `ResourceNotFoundError` if the Resource was not found.
   *
   * @emits `ResourceSetMetadataEvent` when the metadata of the Resource has
   * been set.
   */
  public async setMetadata<const S extends Selector>(
    /**
     * Selector of the Resource to set the metadata of.
     */
    selector: S,

    /**
     * Metadata to set.
     */
    _metadata: MetadataFor<S>,

    /**
     * Options for setting the metadata of the Resource.
     */
    opts?: {
      /**
       * Trace to associate the operation with.
       *
       * @default `null`
       */
      trace?: Trace | null | undefined;

      /**
       * Whether to emit a `ResourceSetMetadataEvent` when the metadata of the
       * Resource has been set.
       *
       * @default `true`
       */
      emit?: boolean | null | undefined;
    },
  ): Promise<ReturnedMetadataFor<S>> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: ResourceSetMetadataEvent.type,
      trace,
    });

    if (!this.index)
      throw new Error(
        `Index has not been initialized. Please initialize the ${S3Storage.name} instance first by invoking the '.start' method.`,
      );

    const found = await this.index
      .query<[IndexRow]>({
        mode: 'DEFERRED',
        statements: [
          {
            sql: 'SELECT * FROM resources WHERE key = ?;',
            params: [selector.key],
            method: 'all',
          },
        ],
      })
      .then(([{ rows }]) => rows[0] ?? null);

    // Throw if the Resource was not found.
    if (!found) throw new ResourceNotFoundError(selector);

    const metadata =
      selector.type === 'namespace'
        ? {
            createdAt: found.created_at ? new Date(found.created_at) : null,
            updatedAt: found.updated_at ? new Date(found.updated_at) : null,
          }
        : {
            createdAt: found.created_at ? new Date(found.created_at) : null,
            updatedAt: found.updated_at ? new Date(found.updated_at) : null,
            size: found.size,
          };

    const cached = this.cache.get(selector.key);

    // If the Resource is cached locally, update the medatadata in the cache.
    if (cached) {
      await writeFile(
        resolve(this.dir, selector.path, 'metadata.json'),
        JSON.stringify(metadata),
      );

      cached.modifiedAt = new Date();
    } else {
      await this.client.putObject(
        { key: `${selector.path}/metadata.json` },
        binaryToByteStream(new TextEncoder().encode(JSON.stringify(metadata))),
        { trace },
      );
    }

    this.logger?.info('updated resource metadata', {
      module: S3Storage.name,
      resource: selector.key,
      trace: trace,
      dur: formatDuration(operation.duration),
    });

    if (emit)
      this.events?.emit(
        ResourceSetMetadataEvent.type,
        new ResourceSetMetadataEvent({
          resource: selector,
          metadata: metadata as MetadataFor<S>,
          trace,
        }),
      );

    return metadata as ReturnedMetadataFor<S>;
  }

  /**
   * Get the size of a specific Resource in bytes.
   *
   * @param selector Selector of the Resource to get the size of.
   * @param opts Options for getting the size of the Resource.
   *
   * @returns Promise resolving with the size of the Resource in bytes.
   *
   * @throws `ResourceNotFoundError` if the Resource was not found.
   *
   * @emits `ResourceGetSizeEvent` when the size of the Resource has been retrieved.
   */
  public async getSize(
    /**
     * Selector of the Resource to get the size of.
     */
    selector: Selector<'database' | 'snapshot' | 'branch'>,
    opts?: {
      /**
       * Trace to associate the operation with.
       *
       * @default `null`
       */
      trace?: Trace | null | undefined;

      /**
       * Whether to emit a `ResourceGetSizeEvent` when the size of the Resource has been retrieved.
       *
       * @default `true`
       */
      emit?: boolean | null | undefined;
    },
  ): Promise<number> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const emit = opts?.emit ?? true;

    const operation = new Operation({
      type: ResourceGetSizeEvent.type,
      trace,
    });

    if (!this.index)
      throw new Error(
        `Index has not been initialized. Please initialize the ${S3Storage.name} instance first by invoking the '.start' method.`,
      );

    const found = await this.index
      .query<[IndexRow]>({
        mode: 'DEFERRED',
        statements: [
          {
            sql: 'SELECT * FROM resources WHERE key = ?;',
            params: [selector.key],
            method: 'all',
          },
        ],
      })
      .then(([{ rows }]) => rows[0] ?? null);

    // Throw if the Resource was not found.
    if (!found) throw new ResourceNotFoundError(selector);

    const size = found.size as number;

    this.logger?.info('retrieved resource size', {
      module: S3Storage.name,
      resource: selector.key,
      trace: trace,
      dur: formatDuration(operation.duration),
      size: size.toString(),
    });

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
  ): Promise<ByteStream> {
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

    const found = await this.index
      .query<[IndexRow]>({
        mode: 'DEFERRED',
        statements: [
          {
            sql: 'SELECT * FROM resources WHERE key = ?;',
            params: [selector.key],
            method: 'all',
          },
        ],
      })
      .then(([{ rows }]) => rows[0] ?? null);

    // Throw if the Resource was not found.
    if (!found) throw new ResourceNotFoundError(selector);

    const cached = this.cache.get(selector.key);

    // If the Resource is cached, read its contents from the local file system,
    // otherwise read them from S3.
    const contents = cached
      ? await readFile(resolve(this.dir, selector.path, 'db.sqlite')).then((contents) =>
          binaryToByteStream(new Uint8Array(contents)),
        )
      : await this.client.getObject({ key: `${selector.path}/db.sqlite` }, { trace });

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

    return contents;
  }

  /**
   * Set the contents of a specific Resource.
   *
   * @param selector Selector of the Resource to set the contents of.
   * @param contents Contents to set.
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
    contents: ByteStream | Uint8Array | Selector<'database' | 'snapshot' | 'branch'>,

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

    const found = await this.index
      .query<[IndexRow]>({
        mode: 'DEFERRED',
        statements: [
          {
            sql: 'SELECT * FROM resources WHERE key = ?;',
            params: [selector.key],
            method: 'all',
          },
        ],
      })
      .then(([{ rows }]) => rows[0] ?? null);

    // Throw if the Resource was not found.
    if (!found) throw new ResourceNotFoundError(selector);

    const cached = this.cache.get(selector.key);

    // If the Resource is cached, close the current connection.
    if (cached) {
      await cached.connection?.close();
      cached.connection = null;
    }

    switch (true) {
      case contents instanceof ByteStream: {
        const [contentsCacheStream, contentsS3Stream] = splitStream(contents);

        await Promise.all([
          cached
            ? writeFile(
                resolve(this.dir, selector.path, 'db.sqlite'),
                new Uint8Array(),
              ).then(() => {
                const writer = createWriteStream(
                  resolve(this.dir, selector.path, 'db.sqlite'),
                );

                return pipeline(
                  Readable.fromWeb(
                    contentsCacheStream.stream as unknown as WebReadableStream,
                  ),
                  writer,
                );
              })
            : Promise.resolve(),

          this.client.putObject({ key: `${selector.path}/db.sqlite` }, contentsS3Stream, {
            trace,
          }),
        ]);

        break;
      }

      case contents instanceof Uint8Array: {
        const stream = binaryToByteStream(contents);

        const [contentsCacheStream, contentsS3Stream] = splitStream(stream);

        // Create the Resource in the local cache and in S3.
        await Promise.all([
          cached
            ? writeFile(
                resolve(this.dir, selector.path, 'db.sqlite'),
                new Uint8Array(),
              ).then(() => {
                const writer = createWriteStream(
                  resolve(this.dir, selector.path, 'db.sqlite'),
                );

                return pipeline(
                  Readable.fromWeb(
                    contentsCacheStream.stream as unknown as WebReadableStream,
                  ),
                  writer,
                );
              })
            : Promise.resolve(),

          this.client.putObject({ key: `${selector.path}/db.sqlite` }, contentsS3Stream, {
            trace,
          }),
        ]);

        break;
      }

      case contents instanceof Selector: {
        // If the source Resource, to inherit the contents from, is locally
        // replicated, read its state directly.
        if (this.cache.has(contents.key)) {
          const stream = await this.getContents(contents, { trace, emit: false });

          const [contentsCacheStream, contentsS3Stream] = splitStream(stream);

          await Promise.all([
            writeFile(
              resolve(this.dir, selector.path, 'db.sqlite'),
              new Uint8Array(),
            ).then(() => {
              const writer = createWriteStream(
                resolve(this.dir, selector.path, 'db.sqlite'),
              );

              return pipeline(
                Readable.fromWeb(
                  contentsCacheStream.stream as unknown as WebReadableStream,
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
          ]);
        } else {
          const found = await this.index
            .query<[IndexRow]>({
              mode: 'DEFERRED',
              statements: [
                {
                  sql: 'SELECT * FROM resources WHERE key = ?;',
                  params: [contents.key],
                  method: 'all',
                },
              ],
            })
            .then(([{ rows }]) => rows[0] ?? null);

          // Throw if the source Resource was not found.
          if (!found) throw new ResourceNotFoundError(contents);

          // If not replicated locally, clone the source Resource onto the
          // target Resource in S3.

          await this.client.copyObject(
            { key: `${contents.path}/db.sqlite` },
            { key: `${selector.path}/db.sqlite` },
            { trace },
          );
        }

        break;
      }

      default:
        throw new Error(
          'Contents must be provided either as `ByteStream`, `Uint8Array` or `Selector`',
        );
    }

    // If the Resource is cached, open a new Connection.
    if (cached) {
      cached.connection = await this.driver.open(
        resolve(this.dir, selector.path, 'db.sqlite'),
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

    // Ensure the Resource is cached locally.
    await this.get(selector, { trace, emit: false });

    const cached = this.cache.get(selector.key)!;

    // Apply the transaction to the replicated Resource.
    const res = (await cached.connection!.query(transaction, {
      trace,
    })) as TransactionResult<T>;

    // If the query modified the Resource, update its `modifiedAt` timestamp.
    if (transaction.statements.some(isWrite)) cached.modifiedAt = new Date();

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

    const found = await this.index
      .query<[IndexRow]>({
        mode: 'DEFERRED',
        statements: [
          {
            sql: 'SELECT * FROM resources WHERE key = ?;',
            params: [selector.key],
            method: 'all',
          },
        ],
      })
      .then(([{ rows }]) => rows[0] ?? null);

    // Throw if the Resource was not found.
    if (!found) throw new ResourceNotFoundError(selector);

    const cached = this.cache.get(selector.key);

    if (cached) {
      // Synchronize the Resource to S3.
      await this.synchronizeResource(selector, { force: true, trace });

      // Close the open Connection.
      await cached.connection?.close();

      // Remove any cached state.
      this.cache.delete(selector.key);

      // Delete locally replicated state.
      await Promise.all([
        selector.type === 'namespace'
          ? Promise.resolve()
          : rm(resolve(this.dir, selector.path, 'db.sqlite')),

        rm(resolve(this.dir, selector.path, 'metadata.json')),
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

    const [{ rows: resourceEntry }, { rows: childrenEntries }] = await this.index.query<
      [IndexRow, IndexRow]
    >({
      mode: 'DEFERRED',
      statements: [
        {
          sql: 'SELECT * FROM resources WHERE key = ?;',
          params: [selector.key],
          method: 'all',
        },
        {
          sql: 'SELECT * FROM resources WHERE parent = ?;',
          params: [selector.key],
          method: 'all',
        },
      ],
    });

    const found = resourceEntry[0] ?? null;
    const children = childrenEntries.map(({ key }) => new Selector(key));

    // Throw if the Resource was not found.
    if (!found) throw new ResourceNotFoundError(selector);

    // Recursively delete all children Resources.
    // We explicitly first delete the children befre deleting the target
    // Resource so that in case of a process restart, the children will not
    // be left orphaned. Instead, they shall be deleted inside of a separate
    // deletion operation.
    await Promise.all(
      children.map((child) => this.delete(child, { trace, emit: false })),
    );

    const cached = this.cache.get(selector.key);

    // If the Resource is cached, delete its locally cached state.
    if (cached) {
      await cached.connection?.close();
      this.cache.delete(selector.key);

      await Promise.all([
        selector.type === 'namespace'
          ? Promise.resolve()
          : rm(resolve(this.dir, selector.path, 'db.sqlite')),

        rm(resolve(this.dir, selector.path, 'metadata.json')),
      ]);
    }

    await Promise.all([
      selector.type === 'namespace'
        ? Promise.resolve()
        : this.client.deleteObject({ key: `${selector.path}/db.sqlite` }, { trace }),

      this.client.deleteObject({ key: `${selector.path}/metadata.json` }, { trace }),
    ]);

    // Delete the Resource from the Index.
    await this.index.query({
      mode: 'DEFERRED',
      statements: [
        {
          sql: 'DELETE FROM resources WHERE key = ?;',
          params: [selector.key],
          method: 'all',
        },
      ],
    });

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
