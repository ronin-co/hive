import { access, constants } from 'node:fs/promises';
import { Driver, type DriverStartOptions } from '@hive/sdk/driver';
import { UnexpectedErrorEvent } from '@hive/sdk/events';
import { formatDuration } from '@hive/sdk/format';
import type { Logger } from '@hive/sdk/logger';
import type { Trace } from '@hive/sdk/operation';
import { Operation } from '@hive/sdk/operation';
import { SENSIBLE_DEFAULTS } from '@hive/sdk/sqlite';
import type { Statement } from '@hive/sdk/transaction';
import { BunDatabaseConnection } from '@/connection';

export { BunDatabaseConnection } from '@/connection';

const exists = (path: string) =>
  access(path, constants.F_OK)
    .then(() => true)
    .catch(() => false);

type BunDriverConfig = {
  /**
   * List of Statements to provision a `Binding` instance with. Allows for
   * configuring SQLite with custom settings.
   *
   * @default `SENSIBLE_DEFAULTS`
   */
  provision?: Array<Statement> | null | undefined;
};

export class BunDriver extends Driver {
  public static readonly name = 'bun-driver';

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

  constructor(config?: BunDriverConfig) {
    super();

    this.provision = config?.provision ?? SENSIBLE_DEFAULTS;
  }

  public readonly start = (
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
      module: BunDriver.name,
      trace: trace,
      dur: formatDuration(operation.duration),
    });

    return Promise.resolve(this);
  };

  public readonly stop = (opts?: { trace?: Trace | null | undefined }): Promise<this> => {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      trace,
    });

    this.logger?.info('closed driver instance', {
      module: BunDriver.name,
      trace: trace,
      dur: formatDuration(operation.duration),
    });

    return Promise.resolve(this);
  };

  public readonly open = async (
    contents: Uint8Array | ':memory:' | string,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<BunDatabaseConnection> => {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      trace,
    });

    // If a path is provided, try opening the file on disk.
    if (typeof contents === 'string' && contents !== ':memory:')
      await exists(contents)
        .then((exists) => {
          if (!exists) throw new Error('File does not exist');
        })
        .catch((err) => {
          const error = new Error(
            `Unable to open file \`${contents}\`: ${err instanceof Error ? err.message : String(err)}`,
          );

          this.logger?.error('unable to open database file', {
            module: BunDriver.name,
            trace: trace,
            dur: formatDuration(operation.duration),
            path: contents,
            error: error,
          });

          this.onError?.(new UnexpectedErrorEvent({ error, trace }));

          throw error;
        });

    const connection = new BunDatabaseConnection(contents);

    // If provided, provision the `Connection` instance with the
    // provided provisioning statements.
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
      module: BunDriver.name,
      trace: trace,
      dur: formatDuration(operation.duration),
      path: typeof contents === 'string' ? contents : ':memory:',
    });

    return connection;
  };
}
