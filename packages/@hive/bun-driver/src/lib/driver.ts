import { exists } from 'node:fs/promises';
import { Driver } from '@hive/sdk/driver';
import { formatDuration } from '@hive/sdk/format';
import type { Logger } from '@hive/sdk/logger';
import type { Trace } from '@hive/sdk/operation';
import { Operation } from '@hive/sdk/operation';
import type { Statement } from '@hive/sdk/query';
import { BunDatabaseConnection } from '@/lib/connection';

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
    this.provision = config?.provision ?? ([] as Array<Statement>);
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

    const connection = new BunDatabaseConnection(contents);

    // If provided, provision the `Connection` instance with the given Statements.
    if (this.provision.length > 0)
      await connection.query({
        statements: this.provision,
        transaction: false,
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
