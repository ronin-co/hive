import type { DatabaseMetadata } from '@hive/sdk/database';
import { ResourceNotFoundError } from '@hive/sdk/errors';
import { formatDuration } from '@hive/sdk/format';
import { Index, type IndexOptions, type IndexRow } from '@hive/sdk/index';
import type { NamespaceMetadata } from '@hive/sdk/namespace';
import { Operation, type Trace } from '@hive/sdk/operation';
import { type MetadataFor, Selector } from '@hive/sdk/selector';
import type { StatementParamValue } from '@hive/sdk/transaction';

export const S3_STORAGE_INDEX_ROW_SCHEMA: Record<keyof S3StorageIndexRow, string> = {
  key: 'TEXT',
  id: 'TEXT',
  type: 'TEXT',
  parent: 'TEXT',
  size: 'INTEGER',
  indexed_at: 'INTEGER',
  created_at: 'INTEGER',
  modified_at: 'INTEGER',
  scheduled_at: 'INTEGER',
  synchronized_at: 'INTEGER',
};

export interface S3StorageIndexOptions extends IndexOptions {}

export interface S3StorageIndexRow extends IndexRow {
  /**
   * Timestamp of when the Resource is scheduled to be synchronized with S3.
   */
  scheduled_at: number | null;

  /**
   * Timestamp of when the latest snapshot of the Resource was taken and
   * synchronized with S3.
   */
  synchronized_at: number | null;
}

export type S3StorageIndexDatabaseMetadata = DatabaseMetadata & {
  scheduledAt: Date | null;
  synchronizedAt: Date | null;
};

export type S3StorageIndexNamespaceMetadata = NamespaceMetadata & {
  scheduledAt: Date | null;
  synchronizedAt: Date | null;
};

const parseDatabaseMetadata = (
  metadata: S3StorageIndexRow,
): S3StorageIndexDatabaseMetadata => ({
  key: metadata.key,
  type: metadata.type as 'database' | 'snapshot' | 'branch',
  parent: metadata.parent,
  size: metadata.size as number,
  indexedAt: new Date(metadata.indexed_at),
  createdAt: metadata.created_at ? new Date(metadata.created_at) : null,
  modifiedAt: metadata.modified_at ? new Date(metadata.modified_at) : null,
  scheduledAt: metadata.scheduled_at ? new Date(metadata.scheduled_at) : null,
  synchronizedAt: metadata.synchronized_at ? new Date(metadata.synchronized_at) : null,
});

const parseNamespaceMetadata = (
  metadata: S3StorageIndexRow,
): S3StorageIndexNamespaceMetadata => ({
  key: metadata.key,
  type: metadata.type as 'namespace',
  parent: metadata.parent,
  indexedAt: new Date(metadata.indexed_at),
  createdAt: metadata.created_at ? new Date(metadata.created_at) : null,
  modifiedAt: metadata.modified_at ? new Date(metadata.modified_at) : null,
  scheduledAt: metadata.scheduled_at ? new Date(metadata.scheduled_at) : null,
  synchronizedAt: metadata.synchronized_at ? new Date(metadata.synchronized_at) : null,
});

export class S3StorageIndex extends Index {
  public start = async (opts?: {
    trace?: Trace | null | undefined;
    emit?: boolean | null | undefined;
  }): Promise<Index> => {
    // If a start operation is already pending, return the existing promise.
    if (this.pending.start) return this.pending.start;

    const operation = new Operation({
      trace: opts?.trace ?? crypto.randomUUID(),
    });

    // biome-ignore lint/suspicious/noAsyncPromiseExecutor: Implementation.
    this.pending.start = new Promise<S3StorageIndex>(async (resolve, reject) => {
      try {
        // Probe the provided connection and check if a `resources` table exists.
        const [{ rows: columns }] = await this.connection.query<
          [
            {
              cid: number;
              name: keyof S3StorageIndexRow;
              type: string;
              notnull: number;
              dflt_value: string | null;
              pk: number;
            },
          ]
        >({
          mode: 'DEFERRED',
          statements: [
            {
              sql: 'PRAGMA table_info(resources);',
              params: [],
              method: 'all',
            },
          ],
        });

        // If the `resources` table does not exist or does not match the
        // expected schema, perform a refresh.
        if (
          !columns.length ||
          columns.some((column) => !S3_STORAGE_INDEX_ROW_SCHEMA[column.name]) ||
          columns.some(
            (column) => column.type !== S3_STORAGE_INDEX_ROW_SCHEMA[column.name],
          )
        ) {
          this.logger?.info(
            'index is missing or does not match expected schema, performing refresh',
            {
              module: Index.name,
              trace: operation.trace,
              dur: formatDuration(operation.duration),
            },
          );

          await this.refresh({ trace: operation.trace });

          return resolve(this);
        }

        return resolve(this);
      } catch (err) {
        reject(err);
      } finally {
        this.pending.start = null;
      }
    });

    return this.pending.start;
  };

  public stop = async (opts?: {
    trace?: Trace | null | undefined;
    emit?: boolean | null | undefined;
  }): Promise<Index> => {
    // If a stop operation is already pending, return the existing promise.
    if (this.pending.stop) return this.pending.stop;

    const operation = new Operation({
      trace: opts?.trace ?? crypto.randomUUID(),
    });

    // biome-ignore lint/suspicious/noAsyncPromiseExecutor: Implementation.
    this.pending.stop = new Promise<S3StorageIndex>(async (resolve, reject) => {
      try {
        await this.connection.close();

        this.logger?.info('closed index', {
          module: Index.name,
          trace: operation.trace,
          dur: formatDuration(operation.duration),
        });

        resolve(this);
      } catch (err) {
        reject(err);
      } finally {
        this.pending.stop = null;
      }
    });

    return this.pending.stop;
  };

  public refresh = async (opts?: {
    trace?: Trace | null | undefined;
    emit?: boolean | null | undefined;
    parent?: Selector<'namespace' | 'database'> | null | undefined;
  }): Promise<Index> => {
    // If a refresh operation is already pending, return the existing promise.
    if (this.pending.refresh) return this.pending.refresh;

    const operation = new Operation({
      trace: opts?.trace ?? crypto.randomUUID(),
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
              modified_at INTEGER,
              scheduled_at INTEGER,
              synchronized_at INTEGER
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
        trace: operation.trace,
        emit: false,

        // Important: Ensure Resources are listed directly from S3.
        index: false,
      });

      // Insert the Resources into the index.
      await this.connection.query({
        mode: 'DEFERRED',
        statements: children.map((child) => {
          const selector = new Selector(child.key);

          return {
            sql: `INSERT INTO resources_${run} (id, type, key, parent, size, indexed_at, created_at, modified_at, scheduled_at, synchronized_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
            params: [
              selector.id,
              selector.type,
              selector.key,
              selector.parent?.key ?? null,
              selector.type === 'namespace' ? null : 0,
              Date.now(),
              null,
              null,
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
    await indexChildren(opts?.parent ?? null);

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
          sql: 'DROP INDEX IF EXISTS idx_resources_scheduled_at;',
          params: [],
          method: 'all',
        },
        {
          sql: 'DROP INDEX IF EXISTS idx_resources_synchronized_at;',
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
        {
          sql: 'CREATE INDEX IF NOT EXISTS idx_resources_scheduled_at ON resources (scheduled_at);',
          params: [],
          method: 'all',
        },
        {
          sql: 'CREATE INDEX IF NOT EXISTS idx_resources_synchronized_at ON resources (synchronized_at);',
          params: [],
          method: 'all',
        },
      ],
    });

    this.logger?.info('refreshed index', {
      module: Index.name,
      trace: operation.trace,
      dur: formatDuration(operation.duration),
    });

    return this;
  };

  public list = async (opts?: {
    trace?: Trace | null | undefined;
    emit?: boolean | null | undefined;
    parent?: Selector<'namespace' | 'database'> | null | undefined;
  }): Promise<
    Array<S3StorageIndexDatabaseMetadata | S3StorageIndexNamespaceMetadata>
  > => {
    const operation = new Operation({
      trace: opts?.trace ?? crypto.randomUUID(),
    });

    const parent = opts?.parent ?? null;

    // If a parent Resource is provided, check if it exists.
    if (parent) {
      const parentExists = await this.connection
        .query<[S3StorageIndexRow]>({
          mode: 'DEFERRED',
          statements: [
            {
              sql: 'SELECT * FROM resources WHERE key = ?;',
              params: [parent?.key ?? null],
              method: 'all',
            },
          ],
        })
        .then(([{ rows }]) => rows[0] ?? null);

      // If the parent Resource does not exist, throw a `ResourceNotFoundError`.
      if (parent && !parentExists) throw new ResourceNotFoundError(parent);
    }

    const [{ rows: res }] = await this.connection.query<[S3StorageIndexRow]>({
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
      trace: operation.trace,
      dur: formatDuration(operation.duration),
      parent: parent?.key ?? null,
      results: res.length.toString(),
    });

    return res.map((row) =>
      row.type === 'namespace' ? parseNamespaceMetadata(row) : parseDatabaseMetadata(row),
    );
  };

  public get = async <const S extends Selector>(
    selector: Selector,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<
    MetadataFor<S> & { scheduledAt: Date | null; synchronizedAt: Date | null }
  > => {
    const operation = new Operation({
      trace: opts?.trace ?? crypto.randomUUID(),
    });

    const res = await this.connection
      .query<[S3StorageIndexRow]>({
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

    // If the Resource was not found, throw a `ResourceNotFoundError`.
    if (!res) throw new ResourceNotFoundError(selector);

    this.logger?.debug('retrieved resource from index', {
      module: Index.name,
      trace: operation.trace,
      dur: formatDuration(operation.duration),
    });

    return selector.type === 'namespace'
      ? (parseNamespaceMetadata(res) as MetadataFor<S> & {
          scheduledAt: Date | null;
          synchronizedAt: Date | null;
        })
      : (parseDatabaseMetadata(res) as unknown as MetadataFor<S> & {
          scheduledAt: Date | null;
          synchronizedAt: Date | null;
        });
  };

  public add = async (
    selector: Selector,
    metadata: DatabaseMetadata | NamespaceMetadata,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<this> => {
    const operation = new Operation({
      trace: opts?.trace ?? crypto.randomUUID(),
    });

    await this.connection.query({
      mode: 'DEFERRED',
      statements: [
        {
          sql: 'INSERT INTO resources (id, type, key, parent, size, indexed_at, created_at, modified_at, scheduled_at, synchronized_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);',
          params: [
            selector.id,
            selector.type,
            selector.key,
            selector.parent?.key ?? null,
            selector.type === 'namespace' ? null : (metadata as DatabaseMetadata).size,
            Date.now(),
            metadata.createdAt?.getTime() ?? null,
            metadata.modifiedAt?.getTime() ?? null,
            null,
            null,
          ],
          method: 'all',
        },
      ],
    });

    this.logger?.debug('added resource to index', {
      module: Index.name,
      trace: operation.trace,
      dur: formatDuration(operation.duration),
    });

    return this;
  };

  public update = async <const S extends Selector>(
    selector: Selector,
    metadata:
      | Pick<DatabaseMetadata, 'size' | 'modifiedAt'>
      | Pick<NamespaceMetadata, 'modifiedAt'>
      | Partial<
          Pick<DatabaseMetadata, 'size' | 'modifiedAt'> & {
            scheduledAt: Date | null;
            synchronizedAt: Date | null;
          }
        >
      | Partial<
          Pick<NamespaceMetadata, 'modifiedAt'> & {
            scheduledAt: Date | null;
            synchronizedAt: Date | null;
          }
        >,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<
    MetadataFor<S> & { scheduledAt: Date | null; synchronizedAt: Date | null }
  > => {
    const operation = new Operation({
      trace: opts?.trace ?? crypto.randomUUID(),
    });

    const updates: Partial<
      Record<
        'modified_at' | 'size' | 'scheduled_at' | 'synchronized_at',
        StatementParamValue
      >
    > = {};

    if ('modifiedAt' in metadata)
      updates.modified_at = metadata.modifiedAt?.getTime() ?? null;

    if ('size' in metadata) updates.size = metadata.size;

    if ('scheduledAt' in metadata)
      updates.scheduled_at = metadata.scheduledAt?.getTime() ?? null;

    if ('synchronizedAt' in metadata)
      updates.synchronized_at = metadata.synchronizedAt?.getTime() ?? null;

    const res = await this.connection
      .query<[S3StorageIndexRow]>({
        mode: 'DEFERRED',
        statements: [
          {
            sql: `UPDATE resources SET ${Object.keys(updates)
              .map((key) => `${key} = ?`)
              .join(', ')} WHERE key = ? RETURNING *;`,
            params: [
              ...Object.values(updates).map((value) =>
                value instanceof Date ? value.getTime() : value,
              ),
              selector.key,
            ],
            method: 'all',
          },
        ],
      })
      .then(([{ rows }]) => rows[0] ?? null);

    // If the Resource was not found, throw a `ResourceNotFoundError`.
    if (!res) throw new ResourceNotFoundError(selector);

    this.logger?.debug('updated resource in index', {
      module: Index.name,
      trace: operation.trace,
      dur: formatDuration(operation.duration),
    });

    return selector.type === 'namespace'
      ? (parseNamespaceMetadata(res) as MetadataFor<S> & {
          scheduledAt: Date | null;
          synchronizedAt: Date | null;
        })
      : (parseDatabaseMetadata(res) as unknown as MetadataFor<S> & {
          scheduledAt: Date | null;
          synchronizedAt: Date | null;
        });
  };

  public remove = async (
    selector: Selector,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ): Promise<void> => {
    const operation = new Operation({
      trace: opts?.trace ?? crypto.randomUUID(),
    });

    const res = await this.connection
      .query<[S3StorageIndexRow]>({
        mode: 'DEFERRED',
        statements: [
          {
            sql: 'DELETE FROM resources WHERE key = ? RETURNING *;',
            params: [selector.key],
            method: 'all',
          },
        ],
      })
      .then(([{ rows }]) => rows[0] ?? null);

    // If the Resource was not found, throw a `ResourceNotFoundError`.
    if (!res) throw new ResourceNotFoundError(selector);

    this.logger?.debug('removed resource from index', {
      module: Index.name,
      trace: operation.trace,
      dur: formatDuration(operation.duration),
    });
  };
}
