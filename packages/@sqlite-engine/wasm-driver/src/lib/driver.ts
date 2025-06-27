import { WasmDatabaseConnection } from '@/lib/connection';
import {
  Driver,
  type Logger,
  Operation,
  type Statement,
  type Trace,
  validateSqliteBinary,
} from '@sqlite-engine/sdk';
import { formatDuration } from '@sqlite-engine/sdk/format';
import sqlite3InitModule, { type Sqlite3Static } from '@sqlite.org/sqlite-wasm';

type WasmDriverConfig = {
  /**
   * `Logger` instance to use for logging.
   */
  logger?: Logger | null | undefined;

  /**
   * List of Statements to provision a `Binding` instance with. Allows for
   * configuring SQLite with custom settings.
   */
  provision?: Array<Statement> | null | undefined;

  /**
   * Function to locate the `sqlite3.wasm` binary.
   */
  locateBinary?: (() => string) | null | undefined;
};

export class WasmDriver extends Driver {
  public static readonly name = 'wasm-driver';

  /**
   * Boolean indicating that the `WasmDriver` does not have access to the
   * file-system of the host machine.
   */
  public readonly fs = false;

  /**
   * `Logger` instance to use for logging.
   */
  private readonly logger: Logger | null = null;

  /**
   * List of Statements to provision a `Connection` with after opening it.
   *
   * Allows for applying custom SQLite default settings like WAL mode or a
   * custom page size.
   */
  private readonly provision: Array<Statement>;

  /**
   * If starting, a reference to the pending Promise returned by `.start()`.
   */
  private starting: Promise<this> | null = null;

  /**
   * Reference to the initialized `Sqlite3` instance.
   */
  private sqlite3: Sqlite3Static | null = null;

  /**
   * Function to locate the `sqlite3.wasm` binary.
   */
  private readonly locateBinary: (() => string) | null = null;

  constructor(config?: WasmDriverConfig) {
    super();

    this.logger = config?.logger ?? null;
    this.provision = config?.provision ?? new Array<Statement>();
    this.locateBinary = config?.locateBinary ?? null;
  }

  public readonly start = (opts?: {
    trace?: Trace | null | undefined;
  }): Promise<this> => {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      trace,
    });

    // biome-ignore lint/suspicious/noAsyncPromiseExecutor: Required.
    this.starting = new Promise(async (resolve, reject) => {
      try {
        this.sqlite3 = await sqlite3InitModule({
          locateFile: this.locateBinary ?? undefined,
        });

        this.logger?.info(
          `[${WasmDriver.name}] [${formatDuration(operation.duration)}] started wasm driver`,
          {
            labels: {
              component_name: WasmDriver.name,
            },
            metadata: {
              trace_id: trace,
            },
          },
        );

        resolve(this);
      } catch (err) {
        reject(err);
      } finally {
        this.starting = null;
      }
    });

    return this.starting;
  };

  public readonly stop = (opts?: { trace?: Trace | null | undefined }): Promise<this> => {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      trace,
    });

    this.logger?.info(
      `[${WasmDriver.name}] [${formatDuration(operation.duration)}] stopped wasm driver`,
      {
        labels: {
          component_name: WasmDriver.name,
        },
        metadata: {
          trace_id: trace,
        },
      },
    );

    return Promise.resolve(this);
  };

  public readonly open = async (
    contents: Uint8Array | string,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<WasmDatabaseConnection> => {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      trace,
    });

    if (!this.sqlite3) await this.start();

    // If a path is provided, throw an Error.
    // TODO (@juriadams): Add file-system support.
    if (typeof contents === 'string')
      throw new Error(
        'File-system support is not yet implemented. Please use an adequate Driver.',
      );

    // If binary contents are provided, validate them.
    if (contents instanceof Uint8Array) validateSqliteBinary(contents);

    const connection = new WasmDatabaseConnection(this.sqlite3!, contents);

    // If provided, provision the `Connection` instance with the given Statements.
    if (this.provision.length > 0)
      await connection.query({
        statements: this.provision,
        transaction: false,
        raw: false,
      });

    // Always set the journal mode to WAL and, exclusive to the WASM Driver,
    // set the locking mode to EXCLUSIVE.
    await connection.query({
      raw: false,
      transaction: false,
      statements: ['PRAGMA locking_mode = EXCLUSIVE;', 'PRAGMA journal_mode = WAL;'],
    });

    this.logger?.info(
      `[${WasmDriver.name}] [${formatDuration(operation.duration)}] opened connection`,
      {
        labels: {
          component_name: WasmDriver.name,
        },
        metadata: {
          trace_id: trace,
        },
      },
    );

    return connection;
  };
}
