import { Database, type SQLQueryBindings } from 'bun:sqlite';
import { createReadStream } from 'node:fs';
import { mkdir, stat, unlink } from 'node:fs/promises';
import { resolve } from 'node:path';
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

    this.path = typeof contents === 'string' ? contents : null;

    this.logger = opts?.logger ?? null;
    this.onError = opts?.onError ?? null;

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
    const tmpDir = resolve('.tmp');

    // If the `Database` instance resides on disk, we create a snapshot of the
    // Database and return the contents of the snapshot.
    if (this.path && this.path !== ':memory:') {
      // Create the directory storing temporary files.
      await mkdir(tmpDir, { recursive: true });

      // Create a temporary `Database` instance to use for creating the backup.
      const tmpDb = new Database(this.path);

      // Create the temporary file.
      const tmpPath = resolve(tmpDir, `${crypto.randomUUID()}.tmp`);

      // Truncate the WAL and create a backup of the Database.
      tmpDb.run('PRAGMA wal_checkpoint(TRUNCATE);');
      tmpDb.run('VACUUM INTO ?;', [tmpPath]);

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
              module: BunDatabaseConnection.name,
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
            module: BunDatabaseConnection.name,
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
                  rows: (prepared.values() ?? []) as Array<T[number]>,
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
