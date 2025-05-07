import {
  DatabaseDescriptor,
  ErrorEvent,
  type EventEmitter,
  type EventMap,
  type Logger,
  Operation,
  ResourceQueryEvent,
  SnapshotDescriptor,
  type Storage,
  StorageDeleteEvent,
  type Trace,
  isWrite,
} from '@sqlite-engine/sdk';
import { type Cron, parseCronExpression } from 'cron-schedule';
import { TimerBasedCronScheduler as Scheduler } from 'cron-schedule/schedulers/timer-based.js';

export type SnapshotCreationReason = 'MANUAL' | 'SCHEDULED' | null;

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
  logger: Logger | null | undefined;

  /**
   * Schedule in cron format at which Snapshots will be created.
   *
   * Only Resources which had changes since their last Snapshot will be
   * snapshotted again.
   *
   * By default, a new Snapshot will be created every hour.
   */
  schedule?: string | null | undefined;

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

    this.cron = config.schedule ? parseCronExpression(config.schedule) : null;
  }

  /**
   * Internal method to create a Snapshot of a Resource.
   *
   * @param resource Details about the Resource to snapshot.
   * @param opts Options for the operation.
   *
   * @returns Promise resolving when the Snapshot has been created.
   */
  private readonly snapshot = (
    resource: DatabaseDescriptor,
    opts?: {
      reason?: string | null | undefined;
      trace?: Trace | null | undefined;
    },
  ): Promise<void> => {
    // Check if a Snapshot is already being created of the Database.
    if (this.pending.has(resource.identifier))
      return this.pending.get(resource.identifier)!;

    // biome-ignore lint/suspicious/noAsyncPromiseExecutor: Convenience, all handled.
    const pending = new Promise<void>(async (resolve, reject) => {
      try {
        const trace = opts?.trace ?? crypto.randomUUID();
        const operation = new Operation({
          trace,
        });

        const reason = opts?.reason ?? 'manual creation';

        this.logger?.info(
          `[${SnapshotManager.name}] creating snapshot of ${resource.name} (${reason})`,
          {
            labels: {
              component_name: SnapshotManager.name,
            },
            metadata: {
              trace_id: trace,
              ...operation.labels,
              ...resource.labels,
            },
          },
        );

        const descriptor = new SnapshotDescriptor({
          id: `snapshot-${Date.now()}`,
          database: {
            id: resource.id,
          },
        });

        await this.storage.snapshot(descriptor.database, descriptor, { trace });

        this.logger?.info(
          `[${SnapshotManager.name}] [${operation.duration.toFixed(2)}ms] created snapshot of ${resource.name} (${reason})`,
          {
            labels: {
              component_name: SnapshotManager.name,
            },
            metadata: {
              trace_id: trace,
              ...operation.labels,
              ...resource.labels,
            },
          },
        );

        this.modifications.delete(resource.identifier);

        resolve();
      } catch (error) {
        reject(error);
      } finally {
        this.pending.delete(resource.identifier);
      }
    });

    this.pending.set(resource.identifier, pending);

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
    if (event.resource.identifier === '.index') return;

    // Increment the modifications count for the Database.
    if (isWrite(event.query.statements))
      this.modifications.set(
        event.resource.identifier,
        (this.modifications.get(event.resource.identifier) ?? 0) + 1,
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
    this.modifications.delete(event.resource.identifier);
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
          ...operation.labels,
        },
      },
    );

    const created = new Set<DatabaseDescriptor>();
    const failed = new Set<DatabaseDescriptor>();

    await Promise.all(
      Array.from(this.modifications.keys())
        .map((identifier) => DatabaseDescriptor.fromIdentifier(identifier))
        .map((resource) =>
          this.snapshot(resource, {
            reason,
            trace,
          })
            .then(() => {
              created.add(resource);
            })
            .catch((err) => {
              const error = err instanceof Error ? err : new Error(String(err));

              this.logger?.error(
                `[${SnapshotManager.name}] failed to create snapshot of ${resource.name}: ${error.message}`,
                {
                  labels: {
                    component_name: SnapshotManager.name,
                    ...resource.labels,
                  },
                  metadata: {
                    trace_id: trace,
                    ...operation.labels,
                  },
                },
              );

              this.onError?.(
                new ErrorEvent({
                  error,
                  trace,
                }),
              );

              failed.add(resource);
            }),
        ),
    );

    if (created.size > 0)
      this.logger?.info(
        `[${SnapshotManager.name}] [${operation.duration.toFixed(2)}ms] created snapshots of ${created.size} resources (${reason})`,
        {
          labels: {
            component_name: SnapshotManager.name,
          },
          metadata: {
            trace_id: trace,
            ...operation.labels,
          },
        },
      );

    if (failed.size > 0) {
      this.logger?.warn(
        `[${SnapshotManager.name}] [${operation.duration.toFixed(2)}ms] failed to create snapshots of ${failed.size} resources`,
        {
          labels: {
            component_name: SnapshotManager.name,
          },
          metadata: {
            trace_id: trace,
            ...operation.labels,
          },
        },
      );

      throw new Error(`Failed to create snapshots of ${failed.size} resources.`);
    }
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

    return Promise.resolve(this);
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

    return Promise.resolve(this);
  };
}
