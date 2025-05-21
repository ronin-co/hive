import type {
  BranchDescriptor,
  DatabaseDescriptor,
  ResourceDescriptor,
  SnapshotDescriptor,
} from '@/lib/descriptor';
import type { Trace } from '@/lib/operation';
import type { Query, Row, StatementResult } from '@/lib/query';
import type { Branch, Database, Snapshot } from '@/lib/resource';

export type DatabaseFilter = {
  type: 'database';
};

export type SnapshotFilter = {
  type: 'snapshot';
  database: { id: string };
};

export type BranchFilter = {
  type: 'branch';
  database: { id: string };
};

export type ResourceFilter = DatabaseFilter | SnapshotFilter | BranchFilter;

/**
 * `Storage` instances are responsible for managing the persistence of
 * Resources. They facilitate the creation, retrieval, listing, and deletion
 * of Resources across different storage backends such as local disk, memory,
 * or cloud services like S3.
 *
 * Storage implementations handle the low-level details of where and how
 * Resource data is persisted, providing a consistent interface for the
 * rest of the system to interact with stored Resources regardless of
 * the underlying storage mechanism.
 */
export abstract class Storage {
  /**
   * Start the `Storage` instance.
   *
   * @param opts Options for starting the `Storage` instance.
   *
   * @returns Promise resolving once the `Storage` instance has started.
   *
   * @throws `Error` if an error prevents the `Storage` from starting.
   *
   * @emits `StorageStartEvent` when the `Storage` instance has started.
   */
  public abstract start(opts?: {
    trace?: Trace | null | undefined;
  }): Promise<this>;

  /**
   * Stop the `Storage` instance.
   *
   * @param opts Options for stopping the `Storage` instance.
   *
   * @returns Promise resolving with the `Storage` instance.
   *
   * @throws `Error` if an error prevents the `Storage` from stopping.
   *
   * @emits `StorageStopEvent` when the `Storage` instance has stopped.
   */
  public abstract stop(opts?: {
    trace?: Trace | null | undefined;
  }): Promise<this>;

  /**
   * Create a new `Resource` with the provided contents.
   *
   * @param resource Descriptor of the Resource to create.
   * @param contents Contents of the Resource.
   * @param opts Options for creating the Resource.
   *
   * @returns Promise resolving with the created Resource.
   *
   * @throws `ResourceExistsError` if the Resource already exists.
   * @throws `InvalidBinaryContentsError` if the provided contents are invalid.
   *
   * @emits `StorageCreateEvent` when the Resource has been created.
   */
  public abstract create(
    resource: DatabaseDescriptor,
    contents: Uint8Array,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<Database>;

  public abstract create(
    resource: SnapshotDescriptor,
    contents: Uint8Array,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<Snapshot>;

  public abstract create(
    resource: BranchDescriptor,
    contents: Uint8Array,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<Branch>;

  public abstract create(
    resource: ResourceDescriptor,
    contents: Uint8Array,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<Database | Snapshot | Branch>;

  /**
   * List Resources managed by the `Storage` instance.
   *
   * @param filter Filter to apply when listing the Resources.
   * @param opts Options for listing the Resources.
   *
   * @example ```ts
   * // List all Databases.
   * const databases = await storage.list({
   *   type: 'database',
   * });
   * ```
   *
   * @example ```ts
   * // List all Snapshots for a Database.
   * const snapshots = await storage.list({
   *   type: 'snapshot',
   *   parent: {
   *     id: 'my-db',
   *   },
   * });
   * ```
   *
   * @example ```ts
   * // List all Branches for a Database.
   * const branches = await storage.list({
   *   type: 'branch',
   *   parent: {
   *     id: 'my-db',
   *   },
   * });
   * ```
   *
   * @returns Promise resolving with an array of Resources.
   *
   * @emits `StorageListEvent` when Resources have been listed.
   */
  public abstract list(
    filter: ResourceFilter,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<
    Array<DatabaseDescriptor> | Array<SnapshotDescriptor> | Array<BranchDescriptor>
  >;

  /**
   * Check if a specific Resource is managed by the `Storage` instance.
   *
   * @param resource Descriptor of the Resource to check.
   * @param opts Options for checking the Resource.
   *
   * @returns Promise resolving with a boolean indicating whether the Resource
   * is managed by the `Storage` instance.
   *
   * @emits `StorageHasEvent` when the Resource has been checked.
   */
  public abstract has(
    resource: ResourceDescriptor,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<boolean>;

  /**
   * Get an instance of a specific Resource.
   *
   * @param resource Descriptor of the Resource to get.
   * @param opts Options for getting the Resource.
   *
   * @returns Promise resolving with the requested Resource.
   *
   * @throws `ResourceNotFoundError` if the Resource was not found.
   *
   * @emits `StorageGetEvent` when the Resource has been retrieved.
   */
  public abstract get(
    resource: DatabaseDescriptor,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<Database>;

  public abstract get(
    resource: SnapshotDescriptor,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<Snapshot>;

  public abstract get(
    resource: BranchDescriptor,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<Branch>;

  public abstract get(
    resource: ResourceDescriptor,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<Database | Snapshot | Branch>;

  /**
   * Get the size of a specific Resource in bytes.
   *
   * @param resource Descriptor of the Resource to get the size of.
   * @param opts Options for getting the size of the Resource.
   *
   * @returns Promise resolving with the size of the Resource in bytes.
   *
   * @throws `ResourceNotFoundError` if the Resource was not found.
   *
   * @emits `StorageGetSizeEvent` when the size of the Resource has
   * been retrieved.
   */
  public abstract getSize(
    resource: ResourceDescriptor,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<number>;

  /**
   * Get the hash of a specific Resource.
   *
   * @param resource Descriptor of the Resource to get the hash of.
   * @param opts Options for getting the hash of the Resource.
   *
   * @returns Promise resolving with the hash of the Resource.
   *
   * @throws `ResourceNotFoundError` if the Resource was not found.
   *
   * @emits `StorageGetHashEvent` when the hash of the Resource has
   * been retrieved.
   */
  public abstract getHash(
    resource: ResourceDescriptor,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<string>;

  /**
   * Get the binary contents of a specific Resource.
   *
   * @param resource Descriptor of the Resource to get the contents of.
   * @param opts Options for getting the contents of the Resource.
   *
   * @returns Promise resolving with the contents of the Resource.
   *
   * @throws `ResourceNotFoundError` if the Resource was not found.
   *
   * @emits `StorageGetContentsEvent` when the contents of the Resource have
   * been retrieved.
   */
  public abstract getContents(
    resource: ResourceDescriptor,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<Uint8Array>;

  /**
   * Set the binary contents of a specific Resource.
   *
   * @param resource Descriptor of the Resource to set the contents of.
   * @param contents Contents to set for the Resource.
   * @param opts Options for setting the contents of the Resource.
   *
   * @returns Promise resolving when the contents of the Resource have been set.
   *
   * @throws `ResourceNotFoundError` if the Resource was not found.
   * @throws `InvalidBinaryContentsError` if the provided contents are invalid.
   *
   * @emits `StorageSetContentsEvent` when the contents of the Resource have
   * been set.
   */
  public abstract setContents(
    resource: ResourceDescriptor,
    contents: Uint8Array,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<void>;

  /**
   * Free up any resources associated with a Resource.
   *
   * This method returns a Promise, allowing the `Storage` implementation to
   * perform any outstanding operations or synchronizations before the Resource
   * is marked as freed.
   *
   * @param resource Descriptor of the Resource to free.
   * @param opts Options for freeing the Resource.
   *
   * @returns Promise resolving when the Resource has been freed.
   *
   * @emits `StorageFreeEvent` when the Resource has been freed.
   */
  public abstract free(
    resource: ResourceDescriptor,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<void>;

  /**
   * Delete a specific Resource.
   *
   * @param resource Descriptor of the Resource to delete.
   * @param opts Options for deleting the Resource.
   *
   * @returns Promise resolving when the Resource has been deleted.
   *
   * @throws `ResourceNotFoundError` if the Resource was not found.
   *
   * @emits `StorageDeleteEvent` when the Resource has been deleted.
   */
  public abstract delete(
    resource: ResourceDescriptor,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<void>;

  /**
   * Query a specific Resource.
   *
   * @param resource Descriptor of the Resource to query.
   * @param query Query to execute.
   * @param opts Options for querying the Resource.
   *
   * @returns Promise resolving with the result of the query.
   *
   * @throws `ResourceNotFoundError` if the Resource was not found.
   * @throws `StatementPreparationError` if the query could not be prepared.
   * @throws `StatementExecutionError` if the query could not be executed.
   *
   * @emits `ResourceQueryEvent` when the Resource has been queried.
   */
  public abstract query<T extends Array<Row>>(
    resource: ResourceDescriptor,
    query: Query,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<StatementResult<T>>;

  /**
   * Create a new Snapshot of a Database.
   *
   * @param source Descriptor of the Database to create a Snapshot of.
   * @param target Descriptor of the Snapshot to create.
   * @param opts Options for creating the Snapshot.
   *
   * @returns Promise resolving when the Snapshot has been created.
   *
   * @throws `ResourceNotFoundError` if the Database was not found.
   * @throws `ResourceExistsError` if the Snapshot already exists.
   *
   * @emits `ResourceSnapshotEvent` when the Snapshot has been created.
   */
  public abstract snapshot(
    source: DatabaseDescriptor,
    target: SnapshotDescriptor,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<void>;

  /**
   * Restore a Database from a Snapshot.
   *
   * @param source Descriptor of the Snapshot to restore.
   * @param target Descriptor of the Database to restore.
   * @param opts Options for restoring the Database.
   *
   * @returns Promise resolving when the Database has been restored.
   *
   * @throws `ResourceNotFoundError` if either the Snapshot or Database was
   * not found.
   *
   * @emits `ResourceRestoreEvent` when the Database has been restored.
   */
  public abstract restore(
    source: SnapshotDescriptor,
    target: DatabaseDescriptor,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<void>;

  /**
   * Create a new Branch from a Database.
   *
   * @param source Descriptor of the Database to create a Branch from.
   * @param target Descriptor of the Branch to create.
   * @param opts Options for creating the Branch.
   *
   * @returns Promise resolving when the Branch has been created.
   *
   * @throws `ResourceNotFoundError` if the Database was not found.
   * @throws `ResourceExistsError` if the Branch already exists.
   *
   * @emits `ResourceBranchEvent` when the Branch has been created.
   */
  public abstract branch(
    source: DatabaseDescriptor,
    target: BranchDescriptor,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<void>;

  /**
   * Merge a Branch into a Database.
   *
   * @param source Descriptor of the Branch to merge.
   * @param target Descriptor of the Database to merge the Branch into.
   * @param opts Options for merging the Branch.
   *
   * @returns Promise resolving when the Branch has been merged.
   *
   * @throws `ResourceNotFoundError` if either the Branch or Database was
   * not found.
   *
   * @emits `ResourceMergeEvent` when the Branch has been merged.
   */
  public abstract merge(
    source: BranchDescriptor,
    target: DatabaseDescriptor,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ): Promise<void>;
}
