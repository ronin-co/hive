import type { Connection } from '@hive/sdk/connection';
import type { DatabaseMetadata } from '@hive/sdk/database';
import { ResourceNotFoundError } from '@hive/sdk/errors';
import type { NamespaceMetadata } from '@hive/sdk/namespace';
import type { Trace } from '@hive/sdk/operation';
import { Selector, type MetadataFor } from '@hive/sdk/selector';
import type { Storage } from '@hive/sdk/storage';
import type { ByteStream } from '@hive/streams';

interface IndexOptions {
  storage: Storage;
  connection: Connection;
}

export interface IndexRow {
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

export interface IndexEntry {
  id: string;
  key: string;
  type: Selector['type'];
  path: string;
  parent: string | null;
  size: number | null;
  indexedAt: Date;
  createdAt: Date | null;
  modifiedAt: Date | null;
}

export const parseDatabaseMetadata = (metadata: IndexRow): DatabaseMetadata => ({
  key: metadata.key,
  type: metadata.type as 'database' | 'snapshot' | 'branch',
  parent: metadata.parent,
  size: metadata.size as number,
  indexedAt: new Date(metadata.indexed_at),
  createdAt: metadata.created_at ? new Date(metadata.created_at) : null,
  modifiedAt: metadata.modified_at ? new Date(metadata.modified_at) : null,
});

export const parseNamespaceMetadata = (metadata: IndexRow): NamespaceMetadata => ({
  key: metadata.key,
  type: metadata.type as 'namespace',
  parent: metadata.parent,
  indexedAt: new Date(metadata.indexed_at),
  createdAt: metadata.created_at ? new Date(metadata.created_at) : null,
  modifiedAt: metadata.modified_at ? new Date(metadata.modified_at) : null,
});

export class Index {
  /**
   * Storage instance the Index belongs to.
   */
  private readonly storage: Storage;

  /**
   * Database handle to use for the Index.
   */
  private connection: Connection | null = null;

  constructor(opts: IndexOptions) {
    this.storage = opts.storage;
    this.connection = opts.connection;
  }

  public async start(opts?: {
    trace?: Trace | null | undefined;
    emit?: boolean | null | undefined;
  }): Promise<this> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const _emit = opts?.emit ?? true;

    await this.refresh({ trace, emit: false });

    return this;
  }

  public async stop(): Promise<this> {
    await this.connection?.close();
    this.connection = null;

    return this;
  }

  public async refresh(opts?: {
    trace?: Trace | null | undefined;
    emit?: boolean | null | undefined;
    parent?: Selector<'namespace' | 'database'> | null | undefined;
  }): Promise<this> {
    const trace = opts?.trace ?? crypto.randomUUID();
    const _emit = opts?.emit ?? true;
    const parent = opts?.parent ?? null;

    if (!this.connection)
      throw new Error(
        `Index has not been initialized. Please initialize the Index first by invoking the '.start' method.`,
      );

    const run = crypto.randomUUID().replace(/-/g, '');

    // Create a new temporary table.
    await this.connection.query({
      mode: 'DEFERRED',
      statements: [
        {
          sql: `
            CREATE TABLE IF NOT EXISTS resources_${run} (
              id TEXT PRIMARY KEY,
              type TEXT NOT NULL,
              key TEXT NOT NULL,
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

      if (!this.connection)
        throw new Error(
          `Index has not been initialized. Please initialize the Index first by invoking the '.start' method.`,
        );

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

    return this;
  }

  public async list(
    parent?: Selector<'namespace' | 'database'> | null | undefined,
  ): Promise<Array<DatabaseMetadata | NamespaceMetadata>> {
    if (!this.connection)
      throw new Error(
        `Index has not been initialized. Please initialize the Index first by invoking the '.start' method.`,
      );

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

    return res.map((row) =>
      row.type === 'namespace' ? parseNamespaceMetadata(row) : parseDatabaseMetadata(row),
    );
  }

  public async get<const S extends Selector>(
    selector: Selector,
  ): Promise<MetadataFor<S>> {
    if (!this.connection)
      throw new Error(
        `Index has not been initialized. Please initialize the Index first by invoking the '.start' method.`,
      );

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

    return selector.type === 'namespace'
      ? (parseNamespaceMetadata(res) as MetadataFor<S>)
      : (parseDatabaseMetadata(res) as MetadataFor<S>);
  }

  public async add(metadata: DatabaseMetadata | NamespaceMetadata): Promise<this> {
    if (!this.connection)
      throw new Error(
        `Index has not been initialized. Please initialize the Index first by invoking the '.start' method.`,
      );

    const selector = new Selector(metadata.key);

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

    return this;
  }

  public async remove(selector: Selector): Promise<this> {
    if (!this.connection)
      throw new Error(
        `Index has not been initialized. Please initialize the Index first by invoking the '.start' method.`,
      );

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

    return this;
  }

  public readonly getContents = async (): Promise<ByteStream> => {
    if (!this.connection)
      throw new Error(
        `Index has not been initialized. Please initialize the Index first by invoking the '.start' method.`,
      );

    return this.connection.getContents();
  };
}
