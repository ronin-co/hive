import { access, constants, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Driver, type DriverStartOptions } from '@hive/sdk/driver';
import { UnexpectedErrorEvent } from '@hive/sdk/events';
import { formatDuration } from '@hive/sdk/format';
import type { Logger } from '@hive/sdk/logger';
import type { Trace } from '@hive/sdk/operation';
import { Operation } from '@hive/sdk/operation';
import { SENSIBLE_DEFAULTS } from '@hive/sdk/sqlite';
import type { Statement } from '@hive/sdk/transaction';
import { NodeDatabaseConnection } from '@/connection';

export { NodeDatabaseConnection } from '@/connection';

export const exists = async (path: string) =>
  access(path, constants.F_OK)
    .then(() => true)
    .catch(() => false);

type NodeDriverConfig = {
  /**
   * List of Statements to provision a `Binding` instance with. Allows for
   * configuring SQLite with custom settings.
   *
   * @default `SENSIBLE_DEFAULTS`
   */
  provision?: Array<Statement> | null | undefined;

  /**
   * Path to the temporary directory for storing temporary database files.
   *
   * @default `.tmp/${crypto.randomUUID()}`
   */
  tmpDir?: string | null | undefined;
};

export class NodeDriver extends Driver {
  public static readonly name = 'node-driver';

  /**
   * `Logger` instance to use for logging.
   */
  private logger: Logger | null = null;

  /**
   * Error handler to invoke with any errors which might occur during
   * background tasks.
   */
  private onError: ((event: UnexpectedErrorEvent) => void) | null = null;

  /**
   * List of Statements to provision a `Connection` with after opening it.
   *
   * Allows for applying custom SQLite default settings like WAL mode or a
   * custom page size.
   */
  private readonly provision: Array<Statement>;

  /**
   * Path to the temporary directory for storing temporary database files.
   *
   * Directory is created lazily when needed and cleaned up on stop if it
   * was created.
   */
  private tmpDir: string;

  constructor(config?: NodeDriverConfig) {
    super();

    this.tmpDir = config?.tmpDir ?? resolve('.tmp', crypto.randomUUID());
    this.provision = config?.provision ?? SENSIBLE_DEFAULTS;
  }

  public readonly start = async (
    opts?: DriverStartOptions & {
      trace?: Trace | null | undefined;
    },
  ): Promise<this> => {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      trace,
    });

    this.logger = opts?.logger ?? null;
    this.onError = opts?.onError ?? null;

    this.logger?.info('initialized driver instance', {
      module: NodeDriver.name,
      trace: trace,
      dur: formatDuration(operation.duration),
    });

    return Promise.resolve(this);
  };

  public readonly stop = async (opts?: {
    trace?: Trace | null | undefined;
  }): Promise<this> => {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      trace,
    });

    // Clean up the temporary directory if it was created.
    if (await exists(this.tmpDir)) {
      await rm(this.tmpDir, { recursive: true, force: true }).catch((err) => {
        const error = new Error(
          `Error cleaning up temporary directory \`${this.tmpDir}\`: ${err instanceof Error ? err.message : String(err)}`,
        );

        this.logger?.error('error cleaning up temporary directory', {
          module: NodeDriver.name,
          trace: trace,
          path: this.tmpDir,
          error: error,
        });

        throw error;
      });
    }

    this.logger?.info('closed driver instance', {
      module: NodeDriver.name,
      trace: trace,
      dur: formatDuration(operation.duration),
    });

    return Promise.resolve(this);
  };

  public readonly open = async (
    contents: Uint8Array | ':memory:' | string,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<NodeDatabaseConnection> => {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      trace,
    });

    // If a path is provided, try opening the file on disk.
    if (typeof contents === 'string' && contents !== ':memory:')
      await access(contents, constants.F_OK).catch((err) => {
        const error = new Error(
          `Unable to open file \`${contents}\`: ${err instanceof Error ? err.message : String(err)}`,
        );

        this.logger?.error('unable to open database file', {
          module: NodeDriver.name,
          trace: trace,
          dur: formatDuration(operation.duration),
          path: contents,
          error: error,
        });

        this.onError?.(new UnexpectedErrorEvent({ error, trace }));

        throw error;
      });

    const connection = new NodeDatabaseConnection(contents, {
      tmpDir: this.tmpDir,
      logger: this.logger,
      onError: this.onError,
    });

    // If provided, provision the `Connection` instance with the
    // provisioning statements.
    if (this.provision.length > 0)
      await connection.query({
        statements:
          // Ensure that, when opening the Database file in-memory, WAL mode is
          // not enabled, since it is not supported.
          typeof contents === 'string' && contents !== ':memory:'
            ? this.provision
            : this.provision.filter(
                (statement) => !statement.sql.includes('journal_mode = WAL'),
              ),
        mode: false,
      });

    this.logger?.debug('opened connection', {
      module: NodeDriver.name,
      trace: trace,
      dur: formatDuration(operation.duration),
      path: typeof contents === 'string' ? contents : ':memory:',
    });

    return connection;
  };
}
