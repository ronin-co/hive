import { Operation, Selector, type SelectorInput } from '@sqlite-engine/sdk';
import {
  type EventEmitter,
  type EventMap,
  type Logger,
  Resource,
  type Storage,
  type Trace,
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
    source: Selector | SelectorInput | Resource,
    target?: Selector | SelectorInput | Resource | null | undefined,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<Resource> => {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      trace,
    });

    const sourceSelector =
      source instanceof Resource
        ? source.selector
        : source instanceof Selector
          ? source
          : new Selector(source);

    const targetSelector = target
      ? target instanceof Resource
        ? target.selector
        : target instanceof Selector
          ? target
          : new Selector(target)
      : null;

    const branch = new Selector(
      targetSelector ?? {
        type: 'branch',
        id: `branch-${Date.now()}`,
        parent: sourceSelector,
      },
    );

    const res = await this.storage.create(branch, sourceSelector, { trace });

    this.logger?.info(
      `[${BranchManager.name}] [${operation.duration.toFixed(2)}ms] created branch of ${sourceSelector.name}`,
      {
        labels: {
          component_name: BranchManager.name,
          source_resource_key: sourceSelector.key,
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
   * @param parent Details about the Resource to list Branches of.
   * @param opts Options for listing Branches.
   *
   * @returns Promise resolving with an array of Branches.
   */
  public readonly list = async (
    parent: Selector | SelectorInput | Resource,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<Array<Selector>> => {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      trace,
    });

    const selector =
      parent instanceof Resource
        ? parent.selector
        : parent instanceof Selector
          ? parent
          : new Selector(parent);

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
    source: Selector | SelectorInput | Resource,
    target: Selector | SelectorInput | Resource,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<void> => {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      trace,
    });

    const sourceSelector =
      source instanceof Resource
        ? source.selector
        : source instanceof Selector
          ? source
          : new Selector(source);

    const targetSelector =
      target instanceof Resource
        ? target.selector
        : target instanceof Selector
          ? target
          : new Selector(target);

    await this.storage.setContents(targetSelector, sourceSelector, { trace });

    this.logger?.info(
      `[${BranchManager.name}] [${operation.duration.toFixed(2)}ms] merged ${sourceSelector.name} to ${targetSelector.name}`,
      {
        labels: {
          component_name: BranchManager.name,
          source_resource_key: sourceSelector.key,
          target_resource_key: targetSelector.key,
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
   * @param resource Details about the Branch to delete.
   * @param opts Options for deleting the Branch.
   *
   * @returns Promise resolving when the Branch has been deleted.
   */
  public readonly delete = async (
    resource: Selector | SelectorInput | Resource,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<void> => {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      trace,
    });

    const selector =
      resource instanceof Resource
        ? resource.selector
        : resource instanceof Selector
          ? resource
          : new Selector(resource);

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
