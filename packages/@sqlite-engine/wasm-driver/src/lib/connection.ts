import { createHash } from 'node:crypto';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import {
  Connection,
  FeatureNotImplementedError,
  type Query,
  type Row,
  StatementExecutionError,
  StatementPreparationError,
  type StatementResult,
} from '@sqlite-engine/sdk';
import { type ByteStream, binaryToByteStream } from '@sqlite-engine/streams';
import type { Database, Sqlite3Static } from '@sqlite.org/sqlite-wasm';

export class WasmDatabaseConnection extends Connection {
  /**
   * Reference to the `Sqlite3Static` instance, used to interact with Databases.
   */
  private readonly sqlite3: Sqlite3Static;

  /**
   * Internal `Database` (from `@sqlite.org/sqlite-wasm`) instance, facilitating
   * native SQLite function bindings.
   */
  private db: Database;

  /**
   * If the binary contents are stored on disk, the path under which they
   * are stored.
   */
  private readonly path: string | null = null;

  constructor(sqlite3: Sqlite3Static, contents: Uint8Array | string) {
    super();

    this.sqlite3 = sqlite3;

    if (typeof contents === 'string')
      throw new Error('`WasmDriver` currently only supports in-memory databases');

    this.db = new sqlite3.oo1.DB();

    // this.db =
    //   typeof contents === 'string'
    //     ? // If a path at which the binary contents are stored on disk is
    //       // provided, create a `Database` instance targeting the file.
    //       new Database(contents)
    //     : // If the binary contents are provided in-memory, create an in-memory
    //       // `Database` instance.
    //       Database.deserialize(contents);
  }

  public readonly getSize = async (): Promise<number> =>
    new Promise((resolve, reject) => {
      try {
        // Truncate the WAL so that the database file reflects the latest state.
        this.db.exec('PRAGMA wal_checkpoint(TRUNCATE);');

        const bytes = this.sqlite3.capi.sqlite3_js_db_export(this.db);

        resolve(bytes.length);
      } catch (err) {
        reject(err);
      }
    });

  public readonly getHash = async (): Promise<string> =>
    // biome-ignore lint/suspicious/noAsyncPromiseExecutor: Required.
    new Promise(async (resolve, reject) => {
      try {
        // Truncate the WAL so that the database file reflects the latest state.
        this.db.exec('PRAGMA wal_checkpoint(TRUNCATE);');

        const bytes = this.sqlite3.capi.sqlite3_js_db_export(this.db);

        const hash = createHash('md5');

        await pipeline(Readable.from(bytes), hash);

        resolve(`md5:${hash.digest('hex')}`);
      } catch (err) {
        reject(err);
      }
    });

  public readonly getContents = async (): Promise<ByteStream> =>
    new Promise((resolve, reject) => {
      try {
        // Truncate the WAL so that the database file reflects the latest state.
        this.db.exec('PRAGMA wal_checkpoint(TRUNCATE);');

        const contents = binaryToByteStream(
          this.sqlite3.capi.sqlite3_js_db_export(this.db),
        );

        resolve(contents);
      } catch (err) {
        reject(err);
      }
    });

  public readonly query = <T extends Array<Row>>(
    query: Query,
  ): Promise<StatementResult<T>> => {
    const { raw, statements, transaction } = query;

    const results: StatementResult<T> = new Array() as StatementResult<T>;

    // biome-ignore lint/complexity/noExcessiveCognitiveComplexity: Negligible.
    return new Promise((resolve, reject) => {
      // If `raw` is set to `true`, throw a `FeatureNotImplementedError`.
      // As of December 2024, this functionality is not yet implemented
      // in `bun:sqlite`.
      if (raw)
        throw new FeatureNotImplementedError(
          'The `raw` flag is not yet implemented for the Bun driver. This is because of a limitation in `bun:sqlite`.',
        );

      try {
        // If the `transaction` flag is truthy, begin a new transaction.
        if (transaction) this.db.exec(`BEGIN ${transaction} TRANSACTION;`);

        for (const statement of statements) {
          let prepared: ReturnType<typeof this.db.prepare>;

          try {
            prepared =
              typeof statement === 'string'
                ? this.db.prepare(statement)
                : this.db.prepare(statement.sql);

            // If the Statement has parameters, bind them now.
            if (typeof statement !== 'string' && statement.params)
              prepared.bind(statement.params);
          } catch (err) {
            const error = err instanceof Error ? err : new Error(String(err));
            throw new StatementPreparationError(error.message, statement);
          }

          try {
            const rows: Array<Row> = [];

            if (prepared.columnCount > 0) {
              while (prepared.step()) {
                const columns = prepared.getColumnNames();
                const values = prepared.get([]);

                const row = Object.fromEntries(
                  columns.map((n, idx) => [n, values[idx]]),
                ) as Row;
                rows.push(row);
              }
            } else {
              // For statements that do not return rows, simply execute it.
              prepared.stepFinalize();
            }

            results.push({
              statement,
              rows,
            });
          } catch (err) {
            const error = err instanceof Error ? err : new Error(String(err));
            throw new StatementExecutionError(error.message, statement);
          } finally {
            // Always finalize the statement to free resources.
            prepared.finalize();
          }
        }

        // If the `transaction` flag is truthy, commit the transaction.
        if (transaction) this.db.exec('COMMIT;');

        resolve(results);
      } catch (err) {
        // If the `transaction` flag is truthy, roll back the transaction.
        if (transaction) this.db.exec('ROLLBACK;');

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
  public readonly close = (): Promise<WasmDatabaseConnection> =>
    new Promise((resolve, reject) => {
      try {
        this.db.close();

        resolve(this);
      } catch (err) {
        reject(err);
      }
    });
}
