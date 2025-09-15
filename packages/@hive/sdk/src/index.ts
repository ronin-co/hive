import type { Connection } from '@/connection';
import type { DatabaseMetadata } from '@/database';
import type { Logger } from '@/logger';
import type { NamespaceMetadata } from '@/namespace';
import type { Trace } from '@/operation';
import type { MetadataFor, Selector } from '@/selector';
import type { Storage } from '@/storage';

/**
 * Minimal required options for an `Index` implementation.
 */
export interface IndexOptions {
  /**
   * Storage instance the Index belongs to.
   */
  storage: Storage;

  /**
   * Database handle to use for the Index.
   */
  connection: Connection;

  /**
   * Logger instance to use for logging.
   */
  logger?: Logger | null | undefined;
}

/**
 * Base row structure for a row stored in an `Index` implementation.
 */
export interface IndexRow {
  id: string;
  key: string;
  type: Selector['type'];
  path: string;
  parent: string | null;
  size: number | null;
  indexed_at: number;
  created_at: number | null;
  modified_at: number | null;
}

export abstract class Index {
  /**
   * Logger instance to collect logs from the `Index` instance.
   */
  public readonly logger: Logger | null = null;

  /**
   * Storage instance the `Index` instance belongs to.
   */
  public readonly storage: Storage;

  /**
   * SQLite `Connection` instance the `Index` uses to store state in.
   */
  public readonly connection: Connection;

  /**
   * Map containin references of pending operations on the `Index` instance.
   */
  public pending: {
    start: Promise<Index> | null;
    stop: Promise<Index> | null;
    refresh: Promise<Index> | null;
  };

  constructor(opts: IndexOptions) {
    this.logger = opts.logger ?? null;
    this.storage = opts.storage;
    this.connection = opts.connection;

    this.pending = {
      start: null,
      stop: null,
      refresh: null,
    };
  }

  /**
   * Start the `Index` instance.
   *
   * To prevent race conditions, repeated calls to this method return the same
   * Promise, ensuring the `Index` start is only performed once at a time.
   *
   * @param opts Options for starting the `Index` instance.
   *
   * @returns Promise resolving the `Index` instance once it has started.
   */
  public abstract start: (opts?: {
    /**
     * Trace to associate the operation with.
     *
     * @default `null`
     */
    trace?: Trace | null | undefined;

    /**
     * Whether to emit a `IndexStartEvent` when the `Index` instance
     * has started.
     *
     * @default `true`
     */
    emit?: boolean | null | undefined;
  }) => Promise<Index>;

  /**
   * Stop the `Index` instance.
   *
   * To prevent race conditions, repeated calls to this method return the same
   * Promise, ensuring the `Index` stop is only performed once at a time.
   *
   * @param opts Options for stopping the `Index` instance.
   *
   * @returns Promise resolving the `Index` instance once it has stopped.
   */
  public abstract stop: (opts?: {
    /**
     * Trace to associate the operation with.
     *
     * @default `null`
     */
    trace?: Trace | null | undefined;

    /**
     * Whether to emit a `IndexStopEvent` when the `Index` instance
     * has stopped.
     *
     * @default `true`
     */
    emit?: boolean | null | undefined;
  }) => Promise<Index>;

  /**
   * Refresh the `Index` instance.
   *
   * To prevent race conditions, repeated calls to this method return the same
   * Promise, ensuring the `Index` refresh is only performed once at a time.
   *
   * @param opts Options for refreshing the `Index` instance.
   *
   * @returns Promise resolving the `Index` instance once it has refreshed.
   */
  public abstract refresh: (opts?: {
    /**
     * Optional parent Resource to refresh the children of.
     *
     * @default `null`
     */
    parent?: Selector<'namespace' | 'database'> | null | undefined;

    /**
     * Trace to associate the operation with.
     *
     * @default `null`
     */
    trace?: Trace | null | undefined;

    /**
     * Whether to emit a `IndexRefreshEvent` when the `Index` instance
     * has refreshed.
     *
     * @default `true`
     */
    emit?: boolean | null | undefined;
  }) => Promise<Index>;

  /**
   * List the Resources inside the `Index` instance.
   *
   * @param opts Options for listing the Resources inside the `Index` instance.
   *
   * @returns Promise resolving the Metadata objects of the stored Resources.
   */
  public abstract list: (opts?: {
    /**
     * Optional parent Resource to list the children of.
     *
     * @default `null`
     */
    parent?: Selector<'namespace' | 'database'> | null | undefined;

    /**
     * Trace to associate the operation with.
     *
     * @default `null`
     */
    trace?: Trace | null | undefined;

    /**
     * Whether to emit a `IndexListEvent` when the Resources have been
     * listed.
     *
     * @default `true`
     */
    emit?: boolean | null | undefined;
  }) => Promise<Array<DatabaseMetadata | NamespaceMetadata>>;

  /**
   * Get a specific Resource from the `Index` instance.
   *
   * @param selector Selector of the Resource to get.
   * @param opts Options for getting the Resource.
   *
   * @throws `ResourceNotFoundError` if the Resource was not found.
   *
   * @returns Promise resolving the metadata of the requested Resource.
   */
  public abstract get: <const S extends Selector>(
    selector: Selector,
    opts?: {
      /**
       * Trace to associate the operation with.
       *
       * @default `null`
       */
      trace?: Trace | null | undefined;

      /**
       * Whether to emit a `IndexGetEvent` when the Resource has been
       * retrieved.
       *
       * @default `true`
       */
      emit?: boolean | null | undefined;
    },
  ) => Promise<MetadataFor<S>>;

  /**
   * Add a Resource to the `Index` instance.
   *
   * @param selector Selector of the Resource to add.
   * @param metadata Metadata of the Resource to add.
   * @param opts Options for adding the Resource.
   *
   * @throws `ResourceExistsError` if the Resource already exists.
   *
   * @returns Promise resolving the `Index` instance once the Resource has been added.
   */
  public abstract add: (
    /**
     * Selector of the Resource to add.
     */
    selector: Selector,

    /**
     * Metadata of the Resource to add.
     */
    metadata: DatabaseMetadata | NamespaceMetadata,

    /**
     * Options for adding the Resource.
     */
    opts?: {
      /**
       * Trace to associate the operation with.
       *
       * @default `null`
       */
      trace?: Trace | null | undefined;

      /**
       * Whether to emit a `IndexAddEvent` when the Resource has been
       * added.
       *
       * @default `true`
       */
      emit?: boolean | null | undefined;
    },
  ) => Promise<this>;

  /**
   * Update a Resource in the `Index` instance.
   *
   * @param selector Selector of the Resource to update.
   * @param metadata Metadata of the Resource to update.
   * @param opts Options for updating the Resource.
   *
   * @throws `ResourceNotFoundError` if the Resource was not found.
   * @throws `ResourceExistsError` if the Resource already exists.
   *
   * @returns Promise resolving the updated metadata of the updated Resource.
   */
  public abstract update: <const S extends Selector>(
    /**
     * Selector of the Resource to update.
     */
    selector: Selector,

    /**
     * Metadata of the Resource to update.
     */
    metadata:
      | Pick<DatabaseMetadata, 'size' | 'modifiedAt'>
      | Pick<NamespaceMetadata, 'modifiedAt'>,

    /**
     * Options for updating the Resource.
     */
    opts?: {
      /**
       * Trace to associate the operation with.
       *
       * @default `null`
       */
      trace?: Trace | null | undefined;

      /**
       * Whether to emit a `IndexUpdateEvent` when the Resource has been
       * updated.
       *
       * @default `true`
       */
      emit?: boolean | null | undefined;
    },
  ) => Promise<MetadataFor<S>>;

  /**
   * Remove a Resource from the `Index` instance.
   *
   * @param selector Selector of the Resource to remove.
   * @param opts Options for removing the Resource.
   *
   * @throws `ResourceNotFoundError` if the Resource was not found.
   *
   * @returns Promise resolving when the Resource has been removed.
   */
  public abstract remove: (
    selector: Selector,
    opts?: {
      trace?: Trace | null | undefined;
      emit?: boolean | null | undefined;
    },
  ) => Promise<void>;
}
