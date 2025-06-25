import { exists } from 'node:fs/promises';
import { BunDatabaseConnection } from '@/lib/connection';
import {
  Driver,
  type Logger,
  Operation,
  type Statement,
  type Trace,
  validateSqliteBinary,
} from '@sqlite-engine/sdk';
import { formatDuration } from '@sqlite-engine/sdk/format';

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

export class BunDriver extends Driver {
  public static readonly name = 'bun-driver';

  /**
   * Boolean indicating that the `BunDriver` has access to the file-system of
   * the host machine.
   */
  public readonly fs = true;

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

  public readonly start = (opts?: {
    trace?: Trace | null | undefined;
  }): Promise<this> => {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      trace,
    });

    this.logger?.info(
      `[${BunDriver.name}] [${formatDuration(operation.duration)}] started bun driver`,
      {
        labels: {
          component_name: BunDriver.name,
        },
        metadata: {
          trace_id: trace,
        },
      },
    );

    return Promise.resolve(this);
  };

  public readonly stop = (opts?: { trace?: Trace | null | undefined }): Promise<this> => {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      trace,
    });

    this.logger?.info(
      `[${BunDriver.name}] [${formatDuration(operation.duration)}] stopped bun driver`,
      {
        labels: {
          component_name: BunDriver.name,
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

    // If binary contents are provided, validate them.
    if (contents instanceof Uint8Array) validateSqliteBinary(contents);

    const connection = new BunDatabaseConnection(contents);

    // If provided, provision the `Connection` instance with the given Statements.
    if (this.provision.length > 0)
      await connection.query({
        statements: this.provision,
        transaction: false,
        raw: false,
      });

    this.logger?.info(
      `[${BunDriver.name}] [${formatDuration(operation.duration)}] opened connection`,
      {
        labels: {
          component_name: BunDriver.name,
        },
        metadata: {
          trace_id: trace,
        },
      },
    );

    return connection;
  };
}
