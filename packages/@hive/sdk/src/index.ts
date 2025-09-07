import type { Connection } from '@hive/sdk/connection';
import type { DatabaseMetadata } from '@hive/sdk/database';
import { ResourceNotFoundError, serializeError } from '@hive/sdk/errors';
import { formatDuration } from '@hive/sdk/format';
import type { Logger } from '@hive/sdk/logger';
import type { NamespaceMetadata } from '@hive/sdk/namespace';
import { Operation, type Trace } from '@hive/sdk/operation';
import { type MetadataFor, Selector } from '@hive/sdk/selector';
import type { Storage } from '@hive/sdk/storage';
import type { StatementParamValue } from '@hive/sdk/transaction';

export interface IndexOptions {
  /**
   * Storage instance the Index belongs to.
   */
  storage: Storage;

  /**
   * Database handle to use for the Index.
   */
  connection: Connection;

  /**
   * Logger instance to use for logging.
   */
  logger?: Logger | null | undefined;
}

interface IndexRow {
  id: string;
  key: string;
  type: Selector['type'];
  path: string;
  parent: string | null;
  size: number | null;
  indexed_at: number;
  created_at: number | null;
  modified_at: number | null;
}

const parseDatabaseMetadata = (metadata: IndexRow): DatabaseMetadata => ({
  key: metadata.key,
  type: metadata.type as 'database' | 'snapshot' | 'branch',
  parent: metadata.parent,
  size: metadata.size as number,
  indexedAt: new Date(metadata.indexed_at),
  createdAt: metadata.created_at ? new Date(metadata.created_at) : null,
  modifiedAt: metadata.modified_at ? new Date(metadata.modified_at) : null,
});

const parseNamespaceMetadata = (metadata: IndexRow): NamespaceMetadata => ({
  key: metadata.key,
  type: metadata.type as 'namespace',
  parent: metadata.parent,
  indexedAt: new Date(metadata.indexed_at),
  createdAt: metadata.created_at ? new Date(metadata.created_at) : null,
  modifiedAt: metadata.modified_at ? new Date(metadata.modified_at) : null,
});

export class Index {
  /**
   * Logger instance to use for logging.
   */
  private readonly logger: Logger | null = null;

  /**
   * Storage instance the Index belongs to.
   */
  private readonly storage: Storage;

  /**
   * Database handle to use for the Index.
   */
  public readonly connection: Connection;

  /**
   * Map containing references to pending operations.
   */
  public pending: {
    start: Promise<Index> | null;
    stop: Promise<Index> | null;
    refresh: Promise<Index> | null;
  };

  constructor(opts: IndexOptions) {
    this.logger = opts.logger ?? null;
    this.storage = opts.storage;
    this.connection = opts.connection;

    this.pending = {
      start: null,
      stop: null,
      refresh: null,
    };
  }

  public async start(opts?: {
    trace?: Trace | null | undefined;
    emit?: boolean | null | undefined;
  }): Promise<Index> {
    // If a start operation is already pending, return the existing promise.
    if (this.pending.start) return this.pending.start;

    const trace = opts?.trace ?? crypto.randomUUID();

    const operation = new Operation({
      trace,
    });

    // biome-ignore lint/suspicious/noAsyncPromiseExecutor: Implementation.
    this.pending.start = new Promise<Index>(async (resolve, reject) => {
      try {
        // Probe the provided connection and check if a `resources` table exists.
        const [{ rows: tables }] = await this.connection.query<[{ name: string }]>({
          mode: 'DEFERRED',
          statements: [
            {
              sql: 'SELECT name FROM sqlite_master WHERE type = "table";',
              params: [],
              method: 'all',
            },
          ],
        });

        // If a `resources` table already exists, perform a background refresh.
        if (tables.some((table) => table.name === 'resources')) {
          this.logger?.info('performing background refresh', {
            module: Index.name,
            trace: trace,
            dur: formatDuration(operation.duration),
          });

          this.refresh({ trace }).catch((err) => {
            this.logger?.error('error performing background refresh', {
              module: Index.name,
              trace: trace,
              dur: formatDuration(operation.duration),
              err: JSON.stringify(serializeError(err)),
            });
          });

          resolve(this);

          return;
        }

        // Perform an initial index.
        await this.refresh({ trace });

        resolve(this);
      } catch (err) {
        reject(err);
      }
    });

    return this.pending.start;
  }

  public async stop(opts?: {
    trace?: Trace | null | undefined;
    emit?: boolean | null | undefined;
  }): Promise<Index> {
    // If a stop operation is already pending, return the existing promise.
    if (this.pending.stop) return this.pending.stop;

    const trace = opts?.trace ?? crypto.randomUUID();
    const _emit = opts?.emit ?? true;

    const operation = new Operation({
      trace,
    });

    // biome-ignore lint/suspicious/noAsyncPromiseExecutor: Implementation.
    this.pending.stop = new Promise<Index>(async (resolve, reject) => {
      try {
        await this.connection.close();

        this.logger?.info('closed index', {
          module: Index.name,
          trace: trace,
          dur: formatDuration(operation.duration),
        });

        resolve(this);
      } catch (err) {
        reject(err);
      }
    });

    return this.pending.stop;
  }

  public async refresh(opts?: {
    trace?: Trace | null | undefined;
    emit?: boolean | null | undefined;
    parent?: Selector<'namespace' | 'database'> | null | undefined;
  }): Promise<Index> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const _emit = opts?.emit ?? true;
    const parent = opts?.parent ?? null;

    const operation = new Operation({
      trace,
    });

    const run = crypto.randomUUID().replace(/-/g, '');

    // Create a new temporary table.
    await this.connection.query({
      mode: 'DEFERRED',
      statements: [
        {
          sql: `
            CREATE TABLE IF NOT EXISTS resources_${run} (
              key TEXT PRIMARY KEY,
              id TEXT,
              type TEXT NOT NULL,
              parent TEXT,
              size INTEGER,
              indexed_at INTEGER NOT NULL,
              created_at INTEGER,
              modified_at INTEGER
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
      const children = await this.storage.list({
        parent,
        trace,
        emit: false,
        // Ensure Resources are listed directly from S3.
        index: false,
      });

      // Insert the Resources into the index.
      await this.connection.query({
        mode: 'DEFERRED',
        statements: children.map((child) => {
          const selector = new Selector(child.key);

          return {
            sql: `INSERT INTO resources_${run} (id, type, key, parent, size, indexed_at, created_at, modified_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
            params: [
              selector.id,
              selector.type,
              selector.key,
              selector.parent?.key ?? null,
              selector.type === 'namespace' ? null : 0,
              Date.now(),
              null,
              null,
            ],
            method: 'all',
          };
        }),
      });

      // For every Resource, index its children.
      await Promise.all(
        children.map((child) => {
          const selector = new Selector(child.key);

          return selector.type === 'namespace' || selector.type === 'database'
            ? indexChildren(selector as Selector<'namespace' | 'database'>)
            : Promise.resolve();
        }),
      );
    };

    // Begin recursively indexing the children of the parent Resource.
    await indexChildren(parent);

    // Replace the existing 'resources' table with the new one.
    await this.connection.query({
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
      module: Index.name,
      trace: trace,
      dur: formatDuration(operation.duration),
    });

    return this;
  }

  public async list(opts?: {
    trace?: Trace | null | undefined;
    emit?: boolean | null | undefined;
    parent?: Selector<'namespace' | 'database'> | null | undefined;
  }): Promise<Array<DatabaseMetadata | NamespaceMetadata>> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const _emit = opts?.emit ?? true;
    const parent = opts?.parent ?? null;

    const operation = new Operation({
      trace,
    });

    const [{ rows: res }] = await this.connection.query<[IndexRow]>({
      mode: 'DEFERRED',
      statements: [
        {
          sql: `SELECT * FROM resources WHERE parent ${parent ? '= ?' : 'IS NULL'};`,
          params: parent ? [parent.key] : [],
          method: 'all',
        },
      ],
    });

    this.logger?.debug('listed resources', {
      module: Index.name,
      trace: trace,
      dur: formatDuration(operation.duration),
      parent: parent?.key ?? null,
      results: res.length.toString(),
    });

    return res.map((row) =>
      row.type === 'namespace' ? parseNamespaceMetadata(row) : parseDatabaseMetadata(row),
    );
  }

  public async get<const S extends Selector>(
    selector: Selector,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<MetadataFor<S>> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const _emit = opts?.emit ?? true;

    const operation = new Operation({
      trace,
    });

    const res = await this.connection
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

    if (!res) throw new ResourceNotFoundError(selector);

    this.logger?.debug('retrieved resource from index', {
      module: Index.name,
      trace: trace,
      dur: formatDuration(operation.duration),
    });

    return selector.type === 'namespace'
      ? (parseNamespaceMetadata(res) as MetadataFor<S>)
      : (parseDatabaseMetadata(res) as MetadataFor<S>);
  }

  public async add(
    selector: Selector,
    metadata: DatabaseMetadata | NamespaceMetadata,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<this> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const _emit = opts?.emit ?? true;

    const operation = new Operation({
      trace,
    });

    await this.connection.query({
      mode: 'DEFERRED',
      statements: [
        {
          sql: 'INSERT INTO resources (id, type, key, parent, size, indexed_at, created_at, modified_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?);',
          params: [
            selector.id,
            selector.type,
            selector.key,
            selector.parent?.key ?? null,
            selector.type === 'namespace' ? null : (metadata as DatabaseMetadata).size,
            Date.now(),
            metadata.createdAt?.getTime() ?? null,
            metadata.modifiedAt?.getTime() ?? null,
          ],
          method: 'all',
        },
      ],
    });

    this.logger?.debug('added resource to index', {
      module: Index.name,
      trace: trace,
      dur: formatDuration(operation.duration),
    });

    return this;
  }

  public async update(
    selector: Selector,
    metadata:
      | Pick<DatabaseMetadata, 'size' | 'modifiedAt'>
      | Pick<NamespaceMetadata, 'modifiedAt'>,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<this> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const _emit = opts?.emit ?? true;

    const operation = new Operation({
      trace,
    });

    const updates: Partial<Record<'modified_at' | 'size', StatementParamValue>> = {};

    if ('modifiedAt' in metadata)
      updates.modified_at = metadata.modifiedAt?.getTime() ?? null;

    if ('size' in metadata) updates.size = metadata.size;

    await this.connection.query({
      mode: 'DEFERRED',
      statements: [
        {
          sql: `UPDATE resources SET ${Object.keys(updates)
            .map((key) => `${key} = ?`)
            .join(', ')} WHERE key = ?;`,
          params: [
            ...Object.values(updates).map((value) =>
              value instanceof Date ? value.getTime() : value,
            ),
            selector.key,
          ],
          method: 'all',
        },
      ],
    });

    this.logger?.debug('updated resource in index', {
      module: Index.name,
      trace: trace,
      dur: formatDuration(operation.duration),
    });

    return this;
  }

  public async remove(
    selector: Selector,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<this> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const _emit = opts?.emit ?? true;

    const operation = new Operation({
      trace,
    });

    await this.connection.query({
      mode: 'DEFERRED',
      statements: [
        {
          sql: 'DELETE FROM resources WHERE key = ?;',
          params: [selector.key],
          method: 'all',
        },
      ],
    });

    this.logger?.debug('removed resource from index', {
      module: Index.name,
      trace: trace,
      dur: formatDuration(operation.duration),
    });

    return this;
  }
}
