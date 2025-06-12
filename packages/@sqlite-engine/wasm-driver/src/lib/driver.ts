import { exists } from 'node:fs/promises';
import { BunDatabaseConnection } from '@/lib/connection';
import {
  Driver,
  type Logger,
  Operation,
  type Statement,
  type Trace,
} from '@sqlite-engine/sdk';
import { formatDuration } from '@sqlite-engine/sdk/format';
import initSqlite from 'sqlite3-wasm';

type BunDriverConfig = {
  /**
   * `Logger` instance to use for logging.
   */
  logger?: Logger | null | undefined;

  /**
   * List of Statements to provision a `Binding` instance with. Allows for
   * configuring SQLite with custom settings.
   */
  provision?: Array<Statement> | null | undefined;
};

export class WasmDriver extends Driver {
  public static readonly name = 'wasm-driver';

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

  constructor(config?: BunDriverConfig) {
    super();

    this.logger = config?.logger ?? null;
    this.provision = config?.provision ?? new Array<Statement>();
  }

  public readonly start = async (opts?: {
    trace?: Trace | null | undefined;
  }): Promise<this> => {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      trace,
    });

    const sqlite = await initSqlite();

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

    return this;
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
  ): Promise<BunDatabaseConnection> => {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      trace,
    });

    // If a path is provided, try opening the file on disk.
    if (typeof contents === 'string')
      await exists(contents)
        .then((exists) => {
          if (!exists) throw new Error('File does not exist');
        })
        .catch((err) => {
          throw new Error(
            `Unable to open file \`${contents}\`: ${err instanceof Error ? err.message : String(err)}`,
          );
        });

    const connection = new BunDatabaseConnection(contents);

    // If provided, provision the `Connection` instance with the given Statements.
    if (this.provision.length > 0)
      await connection.query({
        statements: this.provision,
        transaction: false,
        raw: false,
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
