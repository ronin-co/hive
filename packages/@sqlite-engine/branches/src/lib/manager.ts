import { Operation, Selector } from '@sqlite-engine/sdk';
import type {
  EventEmitter,
  EventMap,
  Logger,
  Resource,
  Storage,
  Trace,
} from '@sqlite-engine/sdk';

export type BranchManagerConfig = {
  /**
   * `Storage` instance to use for reading and persisting Branch state.
   */
  storage: Storage;

  /**
   * `EventEmitter` instance to use for listening to and emitting events.
   */
  events: EventEmitter<EventMap>;

  /**
   * `Logger` instance to use for logging.
   *
   * @default null
   */
  logger?: Logger | null | undefined;
};

export class BranchManager {
  public static readonly name = 'branch-manager';

  /**
   * `Storage` instance to use for reading and persisting Branch state.
   */
  private readonly storage: Storage;

  /**
   * `EventEmitter` instance to use for listening to and emitting events.
   */
  private readonly events: EventEmitter<EventMap>;

  /**
   * `Logger` instance to use for logging.
   */
  private readonly logger: Logger | null;

  /**
   * Map containing references to pending Branch creation promises.
   */
  private readonly pending: Map<string, Promise<void>>;

  constructor(config: BranchManagerConfig) {
    this.storage = config.storage;
    this.events = config.events;
    this.logger = config.logger ?? null;

    this.pending = new Map<string, Promise<void>>();
  }

  /**
   * Start the `BranchManager` instance.
   *
   * @param opts Options for starting the `BranchManager` instance.
   *
   * @returns Promise resolving the `BranchManager` instance.
   */
  public readonly start = async (_opts?: {
    trace?: Trace | null | undefined;
  }): Promise<this> => this;

  /**
   * Stop the `BranchManager` instance.
   *
   * @param opts Options for stopping the `BranchManager` instance.
   *
   * @returns Promise resolving the `BranchManager` instance.
   */
  public readonly stop = async (_opts?: {
    trace?: Trace | null | undefined;
  }): Promise<this> => {
    // Wait for all pending Branch creations to complete.
    await Promise.all(this.pending.values());

    return this;
  };

  /**
   * Branch off a Resource.
   *
   * @param source Details about the Resource to branch off.
   * @param target Details about the Branch to create.
   * @param opts Options for branching off the Resource.
   *
   * @returns Promise resolving when the Branch has been created.
   */
  public readonly create = async (
    source: Selector,
    target?: Selector | null | undefined,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<Resource> => {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      trace,
    });

    const branch = new Selector(
      target ?? {
        type: 'branch',
        id: `branch-${Date.now()}`,
        parent: source,
      },
    );

    const res = await this.storage.create(branch, source, { trace });

    this.logger?.info(
      `[${BranchManager.name}] [${operation.duration.toFixed(2)}ms] created branch of ${source.name}`,
      {
        labels: {
          component_name: BranchManager.name,
          source_resource_key: source.key,
          target_resource_key: branch.key,
        },
        metadata: {
          trace_id: trace,
        },
      },
    );

    return res;
  };

  /**
   * List all Branches of a Resource.
   *
   * @param selector Details about the Resource to list Branches of.
   * @param opts Options for listing Branches.
   *
   * @returns Promise resolving with an array of Branches.
   */
  public readonly list = async (
    selector: Selector,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<Array<Selector>> => {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      trace,
    });

    const res = await this.storage
      .list(selector)
      .then((res) => res.filter(({ type }) => type === 'branch'));

    this.logger?.info(
      `[${BranchManager.name}] [${operation.duration.toFixed(2)}ms] listed ${res.length} branches of ${selector.name}`,
      {
        labels: {
          component_name: BranchManager.name,
          source_resource_key: selector.key,
        },
        metadata: {
          trace_id: trace,
        },
      },
    );

    return res;
  };

  /**
   * Merge a Branch into a Resource.
   *
   * @param source Details about the Branch to merge.
   * @param target Details about the Resource to merge the Branch into.
   * @param opts Options for merging the Branch.
   *
   * @returns Promise resolving when the Branch has been merged.
   */
  public readonly merge = async (
    source: Selector,
    target: Selector,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<void> => {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      trace,
    });

    await this.storage.setContents(target, source, { trace });

    this.logger?.info(
      `[${BranchManager.name}] [${operation.duration.toFixed(2)}ms] merged ${source.name} to ${target.name}`,
      {
        labels: {
          component_name: BranchManager.name,
          source_resource_key: source.key,
          target_resource_key: target.key,
        },
        metadata: {
          trace_id: trace,
        },
      },
    );
  };

  /**
   * Delete a Branch.
   *
   * @param selector Details about the Branch to delete.
   * @param opts Options for deleting the Branch.
   *
   * @returns Promise resolving when the Branch has been deleted.
   */
  public readonly delete = async (
    selector: Selector,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<void> => {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      trace,
    });

    await this.storage.delete(selector, { trace });

    this.logger?.info(
      `[${BranchManager.name}] [${operation.duration.toFixed(2)}ms] deleted branch of ${selector.name}`,
      {
        labels: {
          component_name: BranchManager.name,
          source_resource_key: selector.key,
        },
        metadata: {
          trace_id: trace,
        },
      },
    );
  };
}
