import { exists } from 'node:fs/promises';
import { BunDatabaseBinding } from '@/lib/binding';
import {
  Driver,
  type Logger,
  Operation,
  type Selector,
  type Statement,
  type Trace,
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
};

export class BunDriver extends Driver {
  public static readonly name = 'bun-driver';

  /**
   * `Logger` instance to use for logging.
   */
  private readonly logger: Logger | null = null;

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
    this.provision = config?.provision ?? new Array<Statement>();
    this.bindings = new Map<string, BunDatabaseBinding>();
  }

  public readonly start = (opts?: {
    trace?: Trace | null | undefined;
  }): Promise<this> => {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      trace,
    });

    this.logger?.info(
      `[${BunDriver.name}] [${operation.duration.toFixed(2)}ms] started bun driver`,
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
    selector: Selector,
    contents: Uint8Array | string,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<BunDatabaseBinding> => {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      trace,
    });

    // If a string is provided, meaning the binary contents are provided
    // as a path to a file on disk, ensure the file exists.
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
    this.bindings.set(selector.key, binding);

    this.logger?.info(
      `[${BunDriver.name}] [${operation.duration.toFixed(2)}ms] created binding for ${selector.name}`,
      {
        labels: {
          component_name: BunDriver.name,
          resource_key: selector.key,
        },
        metadata: {
          trace_id: trace,
        },
      },
    );

    return binding;
  };

  public readonly free = async (
    selector: Selector,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<void> => {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      trace,
    });

    // Retrieve the `Binding` instance from the Map of managed `Binding`
    // instances.
    const binding = this.bindings.get(selector.key);

    // If the `Binding` instance exists, close it and remove it from the Map
    // of managed `Binding` instances.
    if (binding) {
      await binding.close();
      this.bindings.delete(selector.key);
    }

    this.logger?.info(
      `[${BunDriver.name}] [${operation.duration.toFixed(2)}ms] freed binding for ${selector.name}`,
      {
        labels: {
          component_name: BunDriver.name,
          resource_key: selector.key,
        },
        metadata: {
          trace_id: trace,
        },
      },
    );
  };
}
