import { Database as SqliteDatabase } from 'bun:sqlite';
import { readFile, stat, writeFile } from 'node:fs/promises';
import {
  Binding,
  ErrorEvent,
  FeatureNotImplementedError,
  type Query,
  type Row,
  StatementExecutionError,
  StatementPreparationError,
  type StatementResult,
  type Trace,
} from '@sqlite-engine/sdk';
import { CryptoHasher } from 'bun';

type BunDatabaseBindingConfig = {
  /**
   * Binary contents to initialize the `Binding` with.
   *
   * Either the raw binary contents or the path of a file where to find the
   * binary contents at.
   */
  contents: Uint8Array | string;

  /**
   * Error handler to invoke when an error occurs inside of a
   * background operation.
   */
  onError?: ((event: ErrorEvent) => void) | null | undefined;
};

export class BunDatabaseBinding extends Binding {
  /**
   * Internal `SqliteDatbase` (from `bun:sqlite`) instance, facilitating
   * native SQLite functio bindings.
   */
  private binding: SqliteDatabase;

  /**
   * If the binary contents are stored on disk, the path under which they
   * are stored.
   */
  private readonly path: string | null;

  /**
   * Error handler to invoke when an error occurs inside of a
   * background operation.
   */
  private readonly onError: ((event: ErrorEvent) => void) | null;

  constructor(config: BunDatabaseBindingConfig) {
    super();

    this.binding =
      typeof config.contents === 'string'
        ? // If a path at which the binary contents are stored on disk is
          // provided, create an `SqliteDatabase` instance targeting the file.
          new SqliteDatabase(config.contents)
        : // If the binary contents are provided in-memory, create an in-memory
          // `SqliteDatabase` instance.
          SqliteDatabase.deserialize(config.contents);

    this.path = typeof config.contents === 'string' ? config.contents : null;

    this.onError = config.onError ?? null;
  }

  public readonly getSize = async (): Promise<number> => {
    const size = this.path
      ? await stat(this.path).then(({ size }) => size)
      : this.binding.serialize().length;

    return size;
  };

  public readonly getHash = async (): Promise<string> => {
    const contents = this.path
      ? await readFile(this.path).then((buffer) => new Uint8Array(buffer))
      : new Uint8Array(this.binding.serialize());

    const hasher = new CryptoHasher('md5');
    hasher.update(contents);

    return `md5:${hasher.digest().toString('hex')}`;
  };

  public readonly getContents = async (): Promise<Uint8Array> => {
    const contents = this.path
      ? await readFile(this.path).then((buffer) => new Uint8Array(buffer))
      : new Uint8Array(this.binding.serialize());

    return contents;
  };

  public readonly setContents = async (
    contents: Uint8Array,
  ): Promise<BunDatabaseBinding> => {
    // Close the current internal `SqliteDatabase` instance.
    this.binding.close();

    // If the binary contents are stored on disk, write the provided contents
    // to the file.
    if (this.path) await writeFile(this.path, contents);

    // Create and persist the reference of a new `SqliteDatabase` instance
    // targeting the provided contents.
    this.binding = this.path
      ? new SqliteDatabase(this.path)
      : SqliteDatabase.deserialize(contents);

    return this;
  };

  public readonly query = <T extends Array<Row>>(
    query: Query,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<StatementResult<T>> => {
    const { raw, statements, transaction } = query;
    const trace = opts?.trace ?? crypto.randomUUID();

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
        this.binding.exec(`BEGIN ${transaction} TRANSACTION;`);

        for (const statement of statements) {
          let prepared: ReturnType<typeof this.binding.prepare>;

          try {
            prepared =
              typeof statement === 'string'
                ? this.binding.prepare(statement)
                : this.binding.prepare(statement.statement, statement.params);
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
        if (transaction) this.binding.exec('COMMIT;');

        resolve(results);
      } catch (err) {
        // If the `transaction` flag is truthy, roll back the transaction.
        if (transaction)
          try {
            this.binding.exec('ROLLBACK;');
          } catch (err) {
            const error = err instanceof Error ? err : new Error(String(err));

            this.onError?.(
              new ErrorEvent({
                trace,
                error,
              }),
            );
          }

        reject(err);
      }
    });
  };

  public readonly close = (): Promise<BunDatabaseBinding> => {
    this.binding.close();

    return Promise.resolve(this);
  };
}
