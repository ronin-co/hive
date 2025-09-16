import { Database, type SQLQueryBindings } from 'bun:sqlite';
import { createReadStream } from 'node:fs';
import { mkdir, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Readable } from 'node:stream';
import { Connection } from '@hive/sdk/connection';
import { StatementExecutionError, StatementPreparationError } from '@hive/sdk/errors';
import type { Trace } from '@hive/sdk/operation';
import type {
  RowObject,
  RowValues,
  StatementResult,
  Transaction,
  TransactionResult,
} from '@hive/sdk/transaction';
import { ByteStream, binaryToByteStream } from '@hive/streams';

export class BunDatabaseConnection extends Connection {
  /**
   * Internal `Database` (from `bun:sqlite`) instance, facilitating
   * native SQLite functio bindings.
   */
  private db: Database;

  /**
   * If the binary contents are stored on disk, the path under which they
   * are stored.
   */
  private readonly path: string | null;

  constructor(contents: Uint8Array | string) {
    super();

    this.path = typeof contents === 'string' ? contents : null;

    this.db =
      typeof contents === 'string'
        ? // If a path at which the binary contents are stored on disk is
          // provided, create a `Database` instance targeting the file.
          new Database(contents)
        : // If the binary contents are provided in-memory, create an in-memory
          // `Database` instance.
          Database.deserialize(contents);
  }

  public readonly getSize = async (): Promise<number> => {
    const size =
      this.path && this.path !== ':memory:'
        ? await stat(this.path).then(({ size }) => size)
        : this.db.serialize().length;

    return size;
  };

  public readonly getContents = async (): Promise<ByteStream> => {
    // If the `Database` instance resides on disk, we create a snapshot of the
    // Database and return the contents of the snapshot.
    if (this.path && this.path !== ':memory:') {
      // Create the directory storing temporary files.
      await mkdir('.tmp', { recursive: true });

      // Create a temporary `Database` instance to use for creating the backup.
      const tmpDb = new Database(this.path);

      // Create the temporary file.
      const tmpPath = resolve('.tmp', `${crypto.randomUUID()}.tmp`);

      // Truncate the WAL and create a backup of the Database.
      tmpDb.run('PRAGMA wal_checkpoint(TRUNCATE);');
      tmpDb.run('VACUUM INTO ?;', [tmpPath]);

      // Get the size of the temporary file.
      const { size } = await stat(tmpPath);

      return new ByteStream(
        Readable.toWeb(
          createReadStream(tmpPath),
        ) as unknown as ReadableStream<Uint8Array>,
        {
          length: size,
        },
      );
    }

    return binaryToByteStream(this.db.serialize());
  };

  public readonly query = <
    T extends ReadonlyArray<RowObject | RowValues> = ReadonlyArray<RowObject | RowValues>,
  >(
    transaction: Transaction,
  ): Promise<TransactionResult<T>> => {
    const { statements, mode } = transaction;

    const results: Array<StatementResult<T[number]>> = [];

    return new Promise((resolve, reject) => {
      try {
        // If the `mode` flag is truthy, begin a new transaction.
        if (mode) this.db.run(`BEGIN ${mode} TRANSACTION;`);

        for (const statement of statements) {
          let prepared: ReturnType<typeof this.db.prepare>;

          try {
            prepared =
              typeof statement === 'string'
                ? this.db.prepare(statement)
                : this.db.prepare(
                    statement.sql,
                    (statement.params as SQLQueryBindings) ?? [],
                  );
          } catch (err) {
            const error = err instanceof Error ? err : new Error(String(err));
            throw new StatementPreparationError(error.message, statement);
          }

          try {
            switch (statement.method) {
              case 'all': {
                results.push({
                  statement,
                  rows: prepared.all() as Array<T>,
                });

                break;
              }

              case 'get': {
                results.push({
                  statement,
                  rows: [prepared.get() as T],
                });

                break;
              }

              case 'values': {
                results.push({
                  statement,
                  rows: prepared.values() as Array<T[number]>,
                });

                break;
              }

              case 'run': {
                prepared.run();

                results.push({
                  statement,
                  rows: [],
                });

                break;
              }
            }
          } catch (err) {
            const error = err instanceof Error ? err : new Error(String(err));
            throw new StatementExecutionError(error.message, statement);
          }
        }

        // If the `mode` flag is truthy, commit the transaction.
        if (mode) this.db.run('COMMIT;');

        resolve(results as TransactionResult<T>);
      } catch (err) {
        // If the `mode` flag is truthy, roll back the transaction.
        if (mode) this.db.run('ROLLBACK;');

        reject(err);
      }
    });
  };

  /**
   * Close the `BunDatabaseConnection` instance.
   *
   * @returns Promise resolving when the `BunDatabaseConnection` instance has
   * been closed.
   */
  public readonly close = (_opts?: {
    trace?: Trace | null | undefined;
  }): Promise<Connection> => {
    this.db.close();

    return Promise.resolve(this);
  };
}
