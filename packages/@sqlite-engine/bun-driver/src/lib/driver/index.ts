import { exists, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { BunDatabaseBinding } from '@/lib/binding';
import {
  Driver,
  type Logger,
  Operation,
  type ResourceDescriptor,
  type Statement,
  type Trace,
  serializeError,
} from '@sqlite-engine/sdk';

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
} & (
  | {
      /**
       * Whether to initialize the `Driver` instance in disk-mode.
       *
       * Either `false` or configuration for running the `Driver` instance
       * in disk-mode.
       *
       * @default false
       */
      disk?: false;
    }
  | {
      /**
       * Whether to initialize the `Driver` instance in disk-mode.
       *
       * Either `true` or configuration for running the `Driver` instance
       * in disk-mode.
       *
       * @default false
       */
      disk: {
        /**
         * Directory path in which binary contents of Resource are prepared
         * and looked up when the `bind` method is called.
         *
         * Either an absolute path or a path relative to the current
         * working directory.
         */
        dir: string;
      };
    }
);

export class BunDriver extends Driver {
  public static readonly name = 'bun-driver';

  /**
   * `Logger` instance to use for logging.
   */
  private readonly logger: Logger | null = null;

  /**
   * Directory to store the binary contents of created `Binding` instances on
   * disk for the lifetime of the `Driver` instance.
   *
   * Has a value of `null` if disk persistence is disabled.
   */
  private readonly dir: string | null = null;

  /**
   * List of Statements to provision a `Binding` instance with. Allows for
   * configuring SQLite with custom settings.
   */
  private readonly provision: Array<Statement>;

  /**
   * Map keeping track of currently open `BunDatabaseBinding` instances.
   */
  private readonly bindings: Map<string, BunDatabaseBinding>;

  constructor(config?: BunDriverConfig) {
    super();

    this.logger = config?.logger ?? null;
    this.dir = config?.disk ? resolve(config.disk.dir) : null;
    this.provision = config?.provision ?? new Array<Statement>();
    this.bindings = new Map<string, BunDatabaseBinding>();
  }

  public readonly start = async (opts?: {
    trace?: Trace | null | undefined;
  }): Promise<this> => {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      trace,
    });

    // If the `Driver` instance is configured to run in disk-mode, ensure the
    // provided directory exists and is accessible.
    if (this.dir) {
      const checkOperation = new Operation({
        trace,
      });

      await exists(this.dir)
        .then((exists) => {
          if (!exists) return mkdir(this.dir!, { recursive: true });
        })
        .catch((err) => {
          const error =
            err instanceof Error
              ? new Error(
                  `Unable to access or create configured directory \`${this.dir}\`: ${err.message}`,
                )
              : new Error(
                  `Unable to access or create configured directory \`${this.dir}\`: ${String(err)}`,
                );

          this.logger?.error(
            `[${BunDriver.name}] [${checkOperation.duration.toFixed(2)}ms] error starting \`BunDriver\`: ${error.message}`,
            {
              labels: {
                component_name: BunDriver.name,
              },
              metadata: {
                ...checkOperation.labels,
                error: JSON.stringify(serializeError(error)),
              },
            },
          );

          throw error;
        });

      this.logger?.info(
        `[${BunDriver.name}] [${checkOperation.duration.toFixed(2)}ms] validated directory access`,
        {
          labels: {
            component_name: BunDriver.name,
          },
          metadata: {
            ...checkOperation.labels,
          },
        },
      );
    }

    this.logger?.info(
      `[${BunDriver.name}] [${operation.duration.toFixed(2)}ms] started bun driver`,
      {
        labels: {
          component_name: BunDriver.name,
        },
        metadata: {
          ...operation.labels,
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
      `[${BunDriver.name}] [${operation.duration.toFixed(2)}ms] stopped bun driver`,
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

  public readonly bind = async (
    resource: ResourceDescriptor,
    contents: Uint8Array | string,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<BunDatabaseBinding> => {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      trace,
    });

    // If the binary contents are persisted on disk, ensure the file exists.
    if (typeof contents === 'string')
      await exists(contents)
        .then((exists) => {
          if (!exists) throw new Error('File does not exist');
        })
        .catch((err) => {
          const error =
            err instanceof Error
              ? new Error(`Unable to open file \`${contents}\`: ${err.message}`)
              : new Error(`Unable to open file \`${contents}\`: ${String(err)}`);

          throw error;
        });

    const binding = new BunDatabaseBinding({
      contents,
    });

    // If provided, provision the `Binding` instance with the given Statements.
    if (this.provision.length > 0)
      await binding.query(
        {
          statements: this.provision,
          transaction: false,
          raw: false,
        },
        {
          trace,
        },
      );

    // Add the `Binding` instance to the Map of managed `Binding` instances.
    this.bindings.set(resource.identifier, binding);

    this.logger?.info(
      `[${BunDriver.name}] [${operation.duration.toFixed(2)}ms] created binding for ${resource.name}`,
      {
        labels: {
          component_name: BunDriver.name,
          ...resource.labels,
        },
        metadata: {
          ...operation.labels,
        },
      },
    );

    return binding;
  };

  public readonly free = async (
    resource: ResourceDescriptor,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<void> => {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      trace,
    });

    // Retrieve the `Binding` instance from the Map of managed `Binding`
    // instances.
    const binding = this.bindings.get(resource.identifier);

    // If the `Binding` instance exists, close it and remove it from the Map
    // of managed `Binding` instances.
    if (binding) {
      await binding.close();
      this.bindings.delete(resource.identifier);
    }

    this.logger?.info(
      `[${BunDriver.name}] [${operation.duration.toFixed(2)}ms] freed binding for ${resource.name}`,
      {
        labels: {
          component_name: BunDriver.name,
          ...resource.labels,
        },
        metadata: {
          trace_id: trace,
        },
      },
    );
  };
}
