import { Database } from 'bun:sqlite';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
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
import { ByteStream, binaryToByteStream } from '@sqlite-engine/streams';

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
    const size = this.path
      ? await stat(this.path).then(({ size }) => size)
      : this.db.serialize().length;

    return size;
  };

  public readonly getHash = async (): Promise<string> => {
    const hash = createHash('md5');

    // If the binary contents are stored on disk, create a readable stream
    // from the file on disk, otherwise create a readable stream from the
    // in-memory database.
    const stream = this.path
      ? createReadStream(this.path)
      : Readable.from(this.db.serialize());

    // Hash the contents received through the stream.
    await pipeline(stream, hash);

    return `md5:${hash.digest('hex')}`;
  };

  public readonly getContents = async (): Promise<ByteStream> => {
    if (this.path) {
      // Perform a WAL checkpoint to reflect the latest changes.
      this.db.exec('PRAGMA wal_checkpoint(TRUNCATE);');

      const size = await this.getSize();

      return new ByteStream(
        Readable.toWeb(
          createReadStream(this.path),
        ) as unknown as ReadableStream<Uint8Array>,
        {
          length: size,
        },
      );
    }

    return binaryToByteStream(this.db.serialize());
  };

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
                : this.db.prepare(statement.sql, statement.params);
          } catch (err) {
            const error = err instanceof Error ? err : new Error(String(err));
            throw new StatementPreparationError(error.message, statement);
          }

          try {
            results.push({
              statement,
              rows: prepared.all() as Array<Row>,
            });
          } catch (err) {
            const error = err instanceof Error ? err : new Error(String(err));
            throw new StatementExecutionError(error.message, statement);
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
  public readonly close = (): Promise<BunDatabaseConnection> => {
    this.db.close();

    return Promise.resolve(this);
  };
}
