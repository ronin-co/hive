import { accessSync, createReadStream, mkdirSync, writeFileSync } from 'node:fs';
import { access, constants, mkdir, stat, unlink } from 'node:fs/promises';
import { resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { Readable } from 'node:stream';
import { Connection } from '@hive/sdk/connection';
import { StatementExecutionError, StatementPreparationError } from '@hive/sdk/errors';
import { UnexpectedErrorEvent } from '@hive/sdk/events';
import type { Logger } from '@hive/sdk/logger';
import type { Trace } from '@hive/sdk/operation';
import type {
  RowObject,
  RowValues,
  StatementResult,
  Transaction,
  TransactionResult,
} from '@hive/sdk/transaction';
import { ByteStream } from '@hive/streams';

const exists = async (path: string) =>
  access(path, constants.F_OK)
    .then(() => true)
    .catch(() => false);

const existsSync = (path: string) => {
  try {
    accessSync(path, constants.F_OK);
    return true;
  } catch {
    return false;
  }
};

/**
 * Valid parameter types that can be bound to SQLite statements.
 * Matches node:sqlite's accepted input types.
 */
type SQLiteParam = string | number | bigint | null | Uint8Array;

export class NodeDatabaseConnection extends Connection {
  /**
   * Internal `DatabaseSync` (from `node:sqlite`) instance, facilitating
   * native SQLite function bindings.
   */
  private db: DatabaseSync;

  /**
   * Path on the source database file on disk. If the contents were provided
   * in-memory, this will be a temporary file.
   */
  private readonly path: string;

  /**
   * Whether the database file is temporary and should be deleted on close.
   * This is true when the database was created from in-memory contents.
   */
  private readonly isTemporary: boolean;

  /**
   * Path to the temporary directory for storing temporary files.
   */
  private readonly tmpDir: string;

  /**
   * Logger instance to use for logging.
   */
  private logger: Logger | null = null;

  /**
   * Error handler to invoke with any errors which might occur during
   * background tasks.
   */
  private onError: ((event: UnexpectedErrorEvent) => void) | null = null;

  constructor(
    contents: Uint8Array | string,
    opts: {
      tmpDir: string;
      logger?: Logger | null | undefined;
      onError?: ((event: UnexpectedErrorEvent) => void) | null | undefined;
    },
  ) {
    super();

    this.logger = opts.logger ?? null;
    this.onError = opts.onError ?? null;
    this.tmpDir = opts.tmpDir;

    if (typeof contents === 'string') {
      // If a path at which the binary contents are stored on disk is
      // provided, create a `DatabaseSync` instance targeting the file.
      this.path = contents;
      this.isTemporary = false;
      this.db = new DatabaseSync(contents);
    } else {
      // Throw an error if the provided contents are empty.
      if (contents.length === 0) throw new Error('Provided contents must not be empty.');

      // Create the temporary directory if it does not exist yet.
      if (!existsSync(this.tmpDir)) mkdirSync(this.tmpDir, { recursive: true });

      // Node does not yet support deserializing from Uint8Array. Hence, we
      // write the contents to a temporary file first.
      const tmpPath = resolve(this.tmpDir, `${crypto.randomUUID()}.db`);

      // Write the contents to a temporary file.
      writeFileSync(tmpPath, contents);

      this.path = tmpPath;
      this.isTemporary = true;
      this.db = new DatabaseSync(tmpPath);
    }
  }

  public readonly getSize = async (): Promise<number> => {
    const { size } = await stat(this.path);

    return size;
  };

  public readonly getContents = async (): Promise<ByteStream> => {
    // Ensure the temporary directory exists.
    if (!(await exists(this.tmpDir))) await mkdir(this.tmpDir, { recursive: true });

    // Create a temporary file path for the backup.
    const tmpPath = resolve(this.tmpDir, `${crypto.randomUUID()}.tmp`);

    // Create a temporary database connection to use for creating the backup.
    const tmpDb = new DatabaseSync(this.path);

    // For disk-based databases with WAL mode, truncate the WAL first.
    if (this.path !== ':memory:') {
      tmpDb.exec('PRAGMA wal_checkpoint(TRUNCATE);');
    }

    // Create a backup of the database.
    const vacuumStmt = tmpDb.prepare('VACUUM INTO ?;');
    vacuumStmt.run(tmpPath);

    // Close the temporary database connection.
    tmpDb.close();

    // Get the size of the temporary file.
    const { size } = await stat(tmpPath);

    // Create a readable stream from the temporary file.
    const nodeStream = createReadStream(tmpPath);
    const webStream = Readable.toWeb(nodeStream) as unknown as ReadableStream<Uint8Array>;

    const logger = this.logger;
    const onError = this.onError;

    // Create a transform stream that passes data through and cleans up on completion.
    const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        controller.enqueue(chunk);
      },
      flush() {
        // Clean up the temporary file when the stream is fully consumed.
        unlink(tmpPath).catch((err) => {
          const error = new Error(
            `Error cleaning up temporary file \`${tmpPath}\`: ${err instanceof Error ? err.message : String(err)}`,
          );

          logger?.error('error cleaning up temporary file', {
            module: NodeDatabaseConnection.name,
            trace: crypto.randomUUID(),
            path: tmpPath,
            error: error,
          });

          onError?.(new UnexpectedErrorEvent({ error, trace: crypto.randomUUID() }));
        });
      },
    });

    // Pipe the file stream through the transform stream, handling cleanup
    // on errors.
    webStream.pipeTo(writable).catch(() => {
      // Attempt cleanup even if streaming failed.
      unlink(tmpPath).catch((unlinkErr) => {
        const error = new Error(
          `Error cleaning up temporary file \`${tmpPath}\`: ${unlinkErr instanceof Error ? unlinkErr.message : String(unlinkErr)}`,
        );

        logger?.error('error cleaning up temporary file', {
          module: NodeDatabaseConnection.name,
          trace: crypto.randomUUID(),
          path: tmpPath,
          error: error,
        });

        onError?.(new UnexpectedErrorEvent({ error, trace: crypto.randomUUID() }));
      });

      // Here, we explicitly avoid throwing the error so that instead, it is
      // handled by the stream.
    });

    return new ByteStream(readable, {
      length: size,
    });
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
        if (mode) this.db.exec(`BEGIN ${mode} TRANSACTION;`);

        for (const statement of statements) {
          let prepared: ReturnType<typeof this.db.prepare>;

          try {
            prepared =
              typeof statement === 'string'
                ? this.db.prepare(statement)
                : this.db.prepare(statement.sql);
          } catch (err) {
            const error = err instanceof Error ? err : new Error(String(err));
            throw new StatementPreparationError(error.message, statement);
          }

          try {
            // Extract parameters for execution
            const params =
              typeof statement !== 'string' && statement.params
                ? Array.isArray(statement.params)
                  ? statement.params
                  : [statement.params]
                : [];

            switch (statement.method) {
              case 'all': {
                results.push({
                  statement,
                  rows: prepared.all(
                    ...(params as Array<SQLiteParam>),
                  ) as unknown as Array<T>,
                });

                break;
              }

              case 'get': {
                const result = prepared.get(...(params as Array<SQLiteParam>));
                results.push({
                  statement,
                  rows: [(result ?? null) as unknown as T],
                });

                break;
              }

              case 'values': {
                // biome-ignore lint/suspicious/noExplicitAny: Incorrectly typed by node:sqlite.
                (prepared as any).setReturnArrays(true);
                results.push({
                  statement,
                  rows: prepared.all(...(params as Array<SQLiteParam>)) as Array<
                    T[number]
                  >,
                });

                break;
              }

              case 'run': {
                prepared.run(...(params as Array<SQLiteParam>));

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
        if (mode) this.db.exec('COMMIT;');

        resolve(results as TransactionResult<T>);
      } catch (err) {
        // If the `mode` flag is truthy, roll back the transaction.
        if (mode) this.db.exec('ROLLBACK;');

        reject(err);
      }
    });
  };

  /**
   * Close the `NodeDatabaseConnection` instance.
   *
   * @returns Promise resolving when the `NodeDatabaseConnection` instance has
   * been closed.
   */
  public readonly close = async (_opts?: {
    trace?: Trace | null | undefined;
  }): Promise<Connection> => {
    this.db.close();

    // If the database was created from in-memory contents, delete the temporary file.
    if (this.isTemporary && (await exists(this.path))) await unlink(this.path);

    return Promise.resolve(this);
  };
}
