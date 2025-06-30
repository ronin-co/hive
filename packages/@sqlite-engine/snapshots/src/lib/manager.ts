import {
  ErrorEvent,
  type EventEmitter,
  type EventMap,
  isWrite,
  type Logger,
  Operation,
  Resource,
  ResourceQueryEvent,
  Selector,
  type SelectorInput,
  type Storage,
  StorageDeleteEvent,
  type Trace,
} from '@sqlite-engine/sdk';
import { formatDuration } from '@sqlite-engine/sdk/format';
import { type Cron, parseCronExpression } from 'cron-schedule';
import { TimerBasedCronScheduler as Scheduler } from 'cron-schedule/schedulers/timer-based.js';

export type SnapshotCreationReason = 'MANUAL' | 'SCHEDULED' | null;

export type CreationPolicy = {
  /**
   * Schedule in cron format at which Snapshots will be created.
   *
   * Only Resources which had changes since their last Snapshot will be
   * snapshotted again.
   *
   * By default, a new Snapshot will be created every hour.
   */
  schedule?: string | null | undefined;
};

export type RetentionPolicy =
  | {
      /**
       * Maximum number of Snapshots
       */
      max?: number | null | undefined;
    }
  | {
      /**
       * Maximum number of day Snapshots are kept for.
       */
      maxAge?: number | null | undefined;
    };

export type SnapshotManagerConfig = {
  /**
   * `Storage` instance to use for reading and persisting Snapshot state.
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

  /**
   * Creation policy configuration for Snapshots.
   *
   * If provided, Snapshots will be created at the specified schedule.
   *
   * @default null
   */
  creation?: CreationPolicy | null | undefined;

  /**
   * Retention policy configuration for Snapshots.
   *
   * If provided, Snapshots not matching the configured policy will
   * be deleted.
   *
   * @default null
   */
  retention?: RetentionPolicy | null | undefined;

  /**
   * Handler errors are passed to occur during background operations.
   *
   * @default null
   */
  onError?: ((event: ErrorEvent) => void) | null | undefined;
};

export class SnapshotManager {
  public static readonly name = 'snapshot-manager';

  /**
   * `Storage` instance to use for reading and persisting Snapshot state.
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
   * Schedule at which, if provided, Snapshots will be taken of
   * modified Databases.
   */
  private readonly cron: Cron | null = null;

  /**
   * Timer that, if running, triggers the creation of Snapshots at the
   * configured schedule.
   */
  private timer: ReturnType<typeof Scheduler.setInterval> | null = null;

  /**
   * Map containing modifications counts for each managed Database.
   */
  private readonly modifications: Map<string, number>;

  /**
   * Map containing references to pending Snapshot creation promises.
   */
  private readonly pending: Map<string, Promise<void>>;

  /**
   * Error handler to invoke with any errors which might occur during
   * background tasks.
   */
  private readonly onError: ((event: ErrorEvent) => void) | null = null;

  constructor(config: SnapshotManagerConfig) {
    this.storage = config.storage;
    this.events = config.events;
    this.logger = config.logger ?? null;
    this.onError = config.onError ?? null;

    this.modifications = new Map<string, number>();
    this.pending = new Map<string, Promise<void>>();

    this.cron = config.creation?.schedule
      ? parseCronExpression(config.creation.schedule)
      : null;
  }

  /**
   * Internal method to create a Snapshot of a Resource.
   *
   * @param selector Details about the Resource to snapshot.
   * @param opts Options for the operation.
   *
   * @returns Promise resolving when the Snapshot has been created.
   */
  private readonly snapshot = (
    selector: Selector,
    opts?: {
      reason?: string | null | undefined;
      trace?: Trace | null | undefined;
    },
  ): Promise<void> => {
    // Check if a Snapshot is already being created of the Database.
    if (this.pending.has(selector.key)) return this.pending.get(selector.key)!;

    // biome-ignore lint/suspicious/noAsyncPromiseExecutor: Convenience, all handled.
    const pending = new Promise<void>(async (resolve, reject) => {
      try {
        const trace = opts?.trace ?? crypto.randomUUID();
        const operation = new Operation({
          trace,
        });

        const reason = opts?.reason ?? 'manual creation';

        this.logger?.info(
          `[${SnapshotManager.name}] creating snapshot of ${selector.name} (${reason})`,
          {
            labels: {
              component_name: SnapshotManager.name,
              resource_key: selector.key,
            },
            metadata: {
              trace_id: trace,
            },
          },
        );

        const snapshot = new Selector({
          type: 'snapshot',
          id: `snapshot-${Date.now()}`,
          parent: selector,
        });

        await this.storage.create(snapshot, selector, { trace });

        this.logger?.info(
          `[${SnapshotManager.name}] [${formatDuration(operation.duration)}] created snapshot of ${selector.name} (${reason})`,
          {
            labels: {
              component_name: SnapshotManager.name,
              resource_key: snapshot.key,
            },
            metadata: {
              trace_id: trace,
            },
          },
        );

        this.modifications.delete(selector.key);

        resolve();
      } catch (error) {
        reject(error);
      } finally {
        this.pending.delete(selector.key);
      }
    });

    this.pending.set(selector.key, pending);

    return pending;
  };

  /**
   * Internal method to handle a Resource query event.
   *
   * @param event Details about the Resource query event.
   */
  private readonly handleQuery = (event: ResourceQueryEvent): void => {
    if (event.resource.type !== 'database') return;

    // Do not create Snapshots of the internal Index Database.
    if (event.resource.key === new Selector({ type: 'database', id: '.index' }).key)
      return;

    // Increment the modifications count for the Database.
    if (isWrite(event.query.statements))
      this.modifications.set(
        event.resource.key,
        (this.modifications.get(event.resource.key) ?? 0) + 1,
      );
  };

  /**
   * Internal method to handle a Storage delete event.
   *
   * @param event Details about the Storage delete event.
   */
  private readonly handleDelete = (event: StorageDeleteEvent): void => {
    if (event.resource.type !== 'database') return;

    // Remove the modifications count for the deleted Database.
    this.modifications.delete(event.resource.key);
  };

  /**
   * Start the `SnapshotManager` instance.
   *
   * @param opts Options for starting the `SnapshotManager` instance.
   *
   * @returns Promise resolving the `SnapshotManager` instance.
   */
  public readonly start = async (_opts?: {
    trace?: Trace | null | undefined;
  }): Promise<this> => {
    if (this.cron) {
      this.events.on(ResourceQueryEvent.type, this.handleQuery);
      this.events.on(StorageDeleteEvent.type, this.handleDelete);

      // Start the `Scheduler` instance based on the provided cron expression.
      this.timer = Scheduler.setInterval(this.cron, () =>
        this.schedule({ reason: 'SCHEDULED' }).catch((err) => {
          const error = err instanceof Error ? err : new Error(String(err));

          this.onError?.(
            new ErrorEvent({
              error,
            }),
          );
        }),
      );
    }

    return this;
  };

  /**
   * Stop the `SnapshotManager` instance.
   *
   * @param opts Options for stopping the `SnapshotManager` instance.
   *
   * @returns Promise resolving the `SnapshotManager` instance.
   */
  public readonly stop = async (_opts?: {
    trace?: Trace | null | undefined;
  }): Promise<this> => {
    if (this.cron) {
      this.events.off('resource:query', this.handleQuery);
      this.events.off('storage:delete', this.handleDelete);
    }

    // Wait for all pending Snapshot creations to complete.
    await Promise.all(this.pending.values());

    // TODO (@juriadams): Persist modifications in Database metadata to recover
    // modification state across restarts.

    this.modifications.clear();

    if (this.timer) Scheduler.clearTimeoutOrInterval(this.timer);

    return this;
  };

  /**
   * Schedule the creation of Snapshots of all Resources that were modified
   * since their last Snapshot was created.
   *
   * If the creation of a Snapshot fails, errors are handled individually
   * and other Snapshot creations will continue to be attempted, though the
   * Promise will reject.
   *
   * If a Snapshot is already being created of a Resource, the ongoing
   * operation will be awaited instead.
   *
   * @example ```
   * // Schedule the creation of Snapshots of all modified Resources.
   * await snapshotManager.schedule();
   * ```
   *
   * @param opts Options for creating Snapshots.
   *
   * @returns Promise resolving when all scheduled Snapshots have been created.
   *
   * @throws `Error` if the creation of one or more Snapshots fails.
   */
  public readonly schedule = async (opts?: {
    reason?: SnapshotCreationReason | null | undefined;
    trace?: Trace | null | undefined;
  }): Promise<void> => {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({
      trace,
    });

    const reason: SnapshotCreationReason = opts?.reason ?? 'MANUAL';

    this.logger?.info(
      `[${SnapshotManager.name}] creating snapshots of ${this.modifications.size} resources (${reason})`,
      {
        labels: {
          component_name: SnapshotManager.name,
        },
        metadata: {
          trace_id: trace,
        },
      },
    );

    const created = new Set<Selector>();
    const failed = new Set<Selector>();

    await Promise.all(
      Array.from(this.modifications.keys())
        .map((key) => Selector.fromKey(key))
        .map((selector) =>
          this.snapshot(selector, {
            reason,
            trace,
          })
            .then(() => {
              created.add(selector);
            })
            .catch((err) => {
              const error = err instanceof Error ? err : new Error(String(err));

              this.logger?.error(
                `[${SnapshotManager.name}] failed to create snapshot of ${selector.name}: ${error.message}`,
                {
                  labels: {
                    component_name: SnapshotManager.name,
                    resource_key: selector.key,
                  },
                  metadata: {
                    trace_id: trace,
                  },
                },
              );

              this.onError?.(
                new ErrorEvent({
                  error,
                  trace,
                }),
              );

              failed.add(selector);
            }),
        ),
    );

    if (created.size > 0)
      this.logger?.info(
        `[${SnapshotManager.name}] [${formatDuration(operation.duration)}] created snapshots of ${created.size} resources (${reason})`,
        {
          labels: {
            component_name: SnapshotManager.name,
          },
          metadata: {
            trace_id: trace,
          },
        },
      );

    if (failed.size > 0) {
      this.logger?.warn(
        `[${SnapshotManager.name}] [${formatDuration(operation.duration)}] failed to create snapshots of ${failed.size} resources`,
        {
          labels: {
            component_name: SnapshotManager.name,
          },
          metadata: {
            trace_id: trace,
          },
        },
      );

      throw new Error(`Failed to create snapshots of ${failed.size} resources.`);
    }
  };

  /**
   * Create a new Snapshot of a Resource.
   *
   * @param source Details about the Resource to create a Snapshot of.
   * @param target Details about the Snapshot to create.
   * @param opts Options for creating the Snapshot.
   *
   * @returns Promise resolving when the Snapshot has been created.
   */
  public readonly create = async (
    source: Selector | SelectorInput | Resource,
    target?: Selector | SelectorInput | Resource,
    opts?: {
      reason?: SnapshotCreationReason | null | undefined;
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

    const snapshot = new Selector(
      targetSelector ?? {
        type: 'snapshot',
        id: `snapshot-${Date.now()}`,
        parent: sourceSelector,
      },
    );

    // Create a new Snapshot Resource from the contents of the
    // provided Resource.
    const res = await this.storage.create(snapshot, sourceSelector, { trace });

    this.logger?.info(
      `[${SnapshotManager.name}] [${operation.duration.toFixed(2)}ms] created snapshot of ${sourceSelector.name}`,
      {
        labels: {
          component_name: SnapshotManager.name,
          source_resource_key: sourceSelector.key,
          target_resource_key: snapshot.key,
        },
        metadata: {
          trace_id: trace,
        },
      },
    );

    return res;
  };

  /**
   * List all Snapshots of a Resource.
   *
   * @param parent Details about the Resource to list Snapshots of.
   * @param opts Options for listing Snapshots.
   *
   * @returns Promise resolving with an array of Snapshots.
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
      .then((res) => res.filter(({ type }) => type === 'snapshot'));

    this.logger?.info(
      `[${SnapshotManager.name}] [${formatDuration(operation.duration)}] listed ${res.length} snapshots of ${selector.name}`,
      {
        labels: {
          component_name: SnapshotManager.name,
          resource_key: selector.key,
        },
        metadata: {
          trace_id: trace,
        },
      },
    );

    return res;
  };

  /**
   * Restore a Snapshot of a Resource.
   *
   * @param source Details about the Snapshot to restore.
   * @param target Details about the Resource to restore the Snapshot to.
   * @param opts Options for restoring the Snapshot.
   *
   * @returns Promise resolving when the Snapshot has been restored.
   */
  public readonly restore = async (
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
      `[${SnapshotManager.name}] [${operation.duration.toFixed(2)}ms] restored ${sourceSelector.name} to ${targetSelector.name}`,
      {
        labels: {
          component_name: SnapshotManager.name,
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
   * Delete a Snapshot of a Resource.
   *
   * @param resource Details about the Snapshot to delete.
   * @param opts Options for deleting the Snapshot.
   *
   * @returns Promise resolving when the Snapshot has been deleted.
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
      `[${SnapshotManager.name}] [${formatDuration(operation.duration)}] deleted snapshot of ${selector.name}`,
      {
        labels: {
          component_name: SnapshotManager.name,
          resource_key: selector.key,
        },
        metadata: {
          trace_id: trace,
        },
      },
    );
  };
}
