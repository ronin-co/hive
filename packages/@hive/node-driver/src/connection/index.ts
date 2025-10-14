import { createReadStream, mkdirSync, writeFileSync } from 'node:fs';
import { mkdir, stat, unlink } from 'node:fs/promises';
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

export class NodeDatabaseConnection extends Connection {
  /**
   * Internal `DatabaseSync` (from `node:sqlite`) instance, facilitating
   * native SQLite function bindings.
   */
  private db: DatabaseSync;

  /**
   * If the binary contents are stored on disk, the path under which they
   * are stored.
   */
  private readonly path: string | null;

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
    opts?: {
      logger?: Logger | null | undefined;
      onError?: ((event: UnexpectedErrorEvent) => void) | null | undefined;
    },
  ) {
    super();

    this.logger = opts?.logger ?? null;
    this.onError = opts?.onError ?? null;

    if (typeof contents === 'string') {
      // If a path at which the binary contents are stored on disk is
      // provided, create a `DatabaseSync` instance targeting the file.
      this.path = contents;
      this.db = new DatabaseSync(contents);
    } else {
      // Node.js's DatabaseSync doesn't support deserializing from Uint8Array.
      // We need to write it to a temporary file first.
      const tmpDir = resolve('.tmp');
      const tmpPath = resolve(tmpDir, `${crypto.randomUUID()}.db`);

      // Ensure the temporary directory exists (synchronous)
      try {
        mkdirSync(tmpDir, { recursive: true });
      } catch {
        // Directory might already exist, ignore
      }

      // Write the buffer to a temporary file (synchronous)
      writeFileSync(tmpPath, contents);

      this.path = tmpPath;
      this.db = new DatabaseSync(tmpPath);
    }
  }

  public readonly getSize = async (): Promise<number> => {
    // For file-based databases, get the file size
    if (this.path && this.path !== ':memory:') {
      return await stat(this.path).then(({ size }) => size);
    }

    // For in-memory databases, we need to create a temporary backup to get the size
    const tmpDir = resolve('.tmp');
    await mkdir(tmpDir, { recursive: true });
    const tmpPath = resolve(tmpDir, `${crypto.randomUUID()}.tmp`);

    // Create a backup to get the size using a prepared statement
    const vacuumStmt = this.db.prepare('VACUUM INTO ?;');
    vacuumStmt.run(tmpPath);

    const { size } = await stat(tmpPath);
    await unlink(tmpPath);

    return size;
  };

  public readonly getContents = async (): Promise<ByteStream> => {
    const tmpDir = resolve('.tmp');

    // If the `DatabaseSync` instance resides on disk, we create a snapshot of the
    // Database and return the contents of the snapshot.
    if (this.path && this.path !== ':memory:') {
      // Create the directory storing temporary files.
      await mkdir(tmpDir, { recursive: true });

      // Create a temporary `DatabaseSync` instance to use for creating the backup.
      const tmpDb = new DatabaseSync(this.path);

      // Create the temporary file.
      const tmpPath = resolve(tmpDir, `${crypto.randomUUID()}.tmp`);

      // Truncate the WAL and create a backup of the Database.
      tmpDb.exec('PRAGMA wal_checkpoint(TRUNCATE);');

      // Use prepared statement for VACUUM INTO with parameter
      const vacuumStmt = tmpDb.prepare('VACUUM INTO ?;');
      vacuumStmt.run(tmpPath);

      // Close the temporary database connection.
      tmpDb.close();

      // Get the size of the temporary file.
      const { size } = await stat(tmpPath);

      // Create a ReadableStream with automatic cleanup.
      const nodeStream = createReadStream(tmpPath);
      const webStream = Readable.toWeb(
        nodeStream,
      ) as unknown as ReadableStream<Uint8Array>;

      const logger = this.logger;
      const onError = this.onError;

      // Create a transform stream that passes data through and cleans up
      // on completion.
      const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>({
        transform(chunk, controller) {
          controller.enqueue(chunk);
        },
        flush() {
          // Cleanup the temporary file when the stream is fully consumed.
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

      // Also handle cleanup on stream errors or cancellation.
      webStream.pipeTo(writable).catch((err) => {
        // Attempt cleanup even if streaming failed.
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

        throw err;
      });

      return new ByteStream(readable, {
        length: size,
      });
    }

    // For in-memory databases, create a temporary file backup and read it
    await mkdir(tmpDir, { recursive: true });
    const tmpPath = resolve(tmpDir, `${crypto.randomUUID()}.tmp`);

    // Create a backup of the in-memory database
    const vacuumStmt = this.db.prepare('VACUUM INTO ?;');
    vacuumStmt.run(tmpPath);

    // Get the size of the temporary file
    const { size } = await stat(tmpPath);

    // Create a ReadableStream with automatic cleanup
    const nodeStream = createReadStream(tmpPath);
    const webStream = Readable.toWeb(nodeStream) as unknown as ReadableStream<Uint8Array>;

    const logger = this.logger;
    const onError = this.onError;

    // Create a transform stream that passes data through and cleans up on completion
    const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        controller.enqueue(chunk);
      },
      flush() {
        // Cleanup the temporary file when the stream is fully consumed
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

    // Also handle cleanup on stream errors or cancellation
    webStream.pipeTo(writable).catch((err) => {
      // Attempt cleanup even if streaming failed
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

      throw err;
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
            // In node:sqlite, prepare only takes the SQL string
            const sql = typeof statement === 'string' ? statement : statement.sql;
            prepared = this.db.prepare(sql);
          } catch (err) {
            const error = err instanceof Error ? err : new Error(String(err));
            throw new StatementPreparationError(error.message, statement);
          }

          try {
            // Get parameters if the statement is an object
            // Filter out any invalid parameter types for node:sqlite
            const params =
              typeof statement !== 'string' && statement.params
                ? Array.isArray(statement.params)
                  ? statement.params.filter(
                      (p) =>
                        p === null ||
                        typeof p === 'string' ||
                        typeof p === 'number' ||
                        typeof p === 'bigint' ||
                        p instanceof Uint8Array,
                    )
                  : [statement.params].filter(
                      (p) =>
                        p === null ||
                        typeof p === 'string' ||
                        typeof p === 'number' ||
                        typeof p === 'bigint' ||
                        p instanceof Uint8Array,
                    )
                : [];

            switch (statement.method) {
              case 'all': {
                results.push({
                  statement,
                  rows: (params.length > 0
                    ? prepared.all(...(params as any))
                    : prepared.all()) as unknown as Array<T>,
                });

                break;
              }

              case 'get': {
                const result =
                  params.length > 0 ? prepared.get(...(params as any)) : prepared.get();
                results.push({
                  statement,
                  rows: [result as unknown as T],
                });

                break;
              }

              case 'values': {
                results.push({
                  statement,
                  rows: (params.length > 0
                    ? prepared.all(...(params as any))
                    : prepared.all()) as unknown as Array<T[number]>,
                });

                break;
              }

              case 'run': {
                if (params.length > 0) {
                  prepared.run(...(params as any));
                } else {
                  prepared.run();
                }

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
  public readonly close = (_opts?: {
    trace?: Trace | null | undefined;
  }): Promise<Connection> => {
    this.db.close();

    return Promise.resolve(this);
  };
}
