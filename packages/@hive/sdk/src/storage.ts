import type { ByteStream } from '@hive/streams';
import type { DatabaseMetadata } from '@/database';
import type { NamespaceMetadata } from '@/namespace';
import type { Trace } from '@/operation';
import type { InstanceFor, MetadataFor, ReturnedMetadataFor, Selector } from '@/selector';
import type { RowObject, RowValues, Transaction, TransactionResult } from '@/transaction';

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
    /**
     * Trace to associate the operation with.
     *
     * @default `null`
     */
    trace?: Trace | null | undefined;

    /**
     * Whether to emit a `StorageStartEvent` when the `Storage` instance
     * has started.
     *
     * @default `true`
     */
    emit?: boolean | null | undefined;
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
    /**
     * Trace to associate the operation with.
     *
     * @default `null`
     */
    trace?: Trace | null | undefined;

    /**
     * Whether to emit a `StorageStopEvent` when the `Storage` instance
     * has stopped.
     *
     * @default `true`
     */
    emit?: boolean | null | undefined;
  }): Promise<this>;

  /**
   * Create a new `Resource` with the provided contents.
   *
   * @param selector Selector of the Resource to create.
   * @param contents Contents of the Resource.
   * @param opts Options for creating the Resource.
   *
   * @example ```
   * // With contents from a `Uint8Array`.
   * const contents = await readFile('my-db.sqlite');
   * const db = await storage.create({ type: 'database', id: 'my-db' }, contents);
   * ```
   *
   * @example ```
   * // With contents from a `ByteStream`.
   * const contents = await streamFile('my-db.sqlite');
   * const db = await storage.create({ type: 'database', id: 'my-db' }, contents);
   * ```
   *
   * @example ```
   * // With contents from a `Selector`.
   * const source = new Selector({ type: 'database', id: 'source-db' });
   * const db = await storage.create({ type: 'database', id: 'my-db' }, source);
   * ```
   *
   * @example ```
   * // With contents from a `Resource`.
   * const source = await storage.create({ type: 'database', id: 'source-db' }, new Uint8Array(8192));
   * const db = await storage.create({ type: 'database', id: 'my-db' }, source);
   * ```
   *
   * @returns Promise resolving with the created Resource.
   *
   * @throws `ResourceExistsError` if the Resource already exists.
   * @throws `ResourceNotFoundError` if the parent Resource does not exist.
   * @throws `InvalidBinaryContentsError` if the provided contents are invalid.
   *
   * @emits `StorageCreateEvent` when the Resource has been created.
   */
  public abstract create<const S extends Selector>(
    selector: S,
    opts?: {
      /**
       * Trace to associate the operation with.
       *
       * @default `null`
       */
      trace?: Trace | null | undefined;

      /**
       * Whether to emit a `StorageCreateEvent` when the Resource has been
       * created.
       *
       * @default `true`
       */
      emit?: boolean | null | undefined;

      /**
       * Whether to check if the parent Resource exists before creating the
       * contents of the Resource.
       *
       * @default `true`
       */
      checkParent?: boolean | null | undefined;
    } & (S['type'] extends 'namespace'
      ? {
          /**
           * Metadata to set for the Namespace.
           *
           * @default `null`
           */
          metadata?: NamespaceMetadata | null | undefined;
        }
      : {
          /**
           * Metadata to set for the Database.
           *
           * @default `null`
           */
          metadata?: Omit<DatabaseMetadata, 'size'> | null | undefined;

          /**
           * Contents to set for the Database.
           *
           * @default `null`
           */
          contents?:
            | ByteStream
            | Uint8Array
            | Selector<'database' | 'snapshot' | 'branch'>
            | null
            | undefined;
        }),
  ): Promise<InstanceFor<S>>;

  /**
   * List Resources managed by the `Storage` instance.
   *
   * @param opts Options for listing Resources.
   *
   * @example ```ts
   * // List all top-level Resources.
   * const resources = await storage.list();
   * ```
   *
   * @example ```ts
   * // List all child Resources of a specific Resource.
   * const children = await storage.list({
   *   parent: {
   *     type: 'database',
   *     id: 'my-db',
   *   },
   * });
   * ```
   *
   * @returns Promise resolving with an array of Resources.
   *
   * @throws `ResourceNotFoundError` if the parent Resource does not exist.
   *
   * @emits `StorageListEvent` when Resources have been listed.
   */
  public abstract list(opts?: {
    /**
     * Selector of the parent Resource to list all child Resources of.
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
     * Whether to emit a `StorageListEvent` when the Resources have been
     * listed.
     *
     * @default `true`
     */
    emit?: boolean | null | undefined;
  }): Promise<Array<Selector>>;

  /**
   * Check if a specific Resource is managed by the `Storage` instance.
   *
   * @param selector Selector of the Resource to check.
   * @param opts Options for checking the Resource.
   *
   * @returns Promise resolving with a boolean indicating whether the Resource
   * is managed by the `Storage` instance.
   *
   * @emits `StorageHasEvent` when the Resource has been checked.
   */
  public abstract has(
    selector: Selector,
    opts?: {
      /**
       * Trace to associate the operation with.
       *
       * @default `null`
       */
      trace?: Trace | null | undefined;

      /**
       * Whether to emit a `StorageHasEvent` when the Resource has been
       * checked.
       *
       * @default `true`
       */
      emit?: boolean | null | undefined;
    },
  ): Promise<boolean>;

  /**
   * Get an instance of a specific Resource.
   *
   * @param selector Selector of the Resource to get.
   * @param opts Options for getting the Resource.
   *
   * @returns Promise resolving with the requested Resource.
   *
   * @throws `ResourceNotFoundError` if the Resource was not found.
   *
   * @emits `StorageGetEvent` when the Resource has been retrieved.
   */
  public abstract get<const S extends Selector>(
    selector: S,
    opts?: {
      /**
       * Trace to associate the operation with.
       *
       * @default `null`
       */
      trace?: Trace | null | undefined;

      /**
       * Whether to emit a `StorageGetEvent` when the Resource has been
       * retrieved.
       *
       * @default `true`
       */
      emit?: boolean | null | undefined;
    },
  ): Promise<InstanceFor<S>>;

  /**
   * Get the metadata of a specific Resource.
   *
   * @param selector Selector of the Resource to get the metadata of.
   * @param opts Options for getting the metadata of the Resource.
   *
   * @returns Promise resolving with the metadata of the Resource.
   *
   * @throws `ResourceNotFoundError` if the Resource was not found.
   *
   * @emits `StorageGetMetadataEvent` when the metadata of the Resource has
   * been retrieved.
   */
  public abstract getMetadata<const S extends Selector>(
    selector: S,
    opts?: {
      /**
       * Trace to associate the operation with.
       *
       * @default `null`
       */
      trace?: Trace | null | undefined;

      /**
       * Whether to emit a `StorageGetMetadataEvent` when the metadata of the
       * Resource has been retrieved.
       *
       * @default `true`
       */
      emit?: boolean | null | undefined;
    },
  ): Promise<ReturnedMetadataFor<S>>;

  /**
   * Set the metadata of a specific Resource.
   *
   * @param selector Selector of the Resource to set the metadata of.
   * @param metadata Metadata to set.
   * @param opts Options for setting the metadata of the Resource.
   *
   * @returns Promise resolving when the metadata of the Resource has been set.
   *
   * @throws `ResourceNotFoundError` if the Resource was not found.
   *
   * @emits `StorageSetMetadataEvent` when the metadata of the Resource has
   * been set.
   */
  public abstract setMetadata<const S extends Selector>(
    selector: S,
    metadata: MetadataFor<S>,
    opts?: {
      /**
       * Trace to associate the operation with.
       *
       * @default `null`
       */
      trace?: Trace | null | undefined;

      /**
       * Whether to emit a `StorageSetMetadataEvent` when the metadata of the
       * Resource has been set.
       *
       * @default `true`
       */
      emit?: boolean | null | undefined;
    },
  ): Promise<ReturnedMetadataFor<S>>;

  /**
   * Get the size of a specific Resource in bytes.
   *
   * @param selector Selector of the Resource to get the size of.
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
    selector: Selector<'database' | 'snapshot' | 'branch'>,
    opts?: {
      /**
       * Trace to associate the operation with.
       *
       * @default `null`
       */
      trace?: Trace | null | undefined;

      /**
       * Whether to emit a `StorageGetSizeEvent` when the size of the Resource
       * has been retrieved.
       *
       * @default `true`
       */
      emit?: boolean | null | undefined;
    },
  ): Promise<number>;

  /**
   * Get the binary contents of a specific Resource.
   *
   * @param selector Selector of the Resource to get the contents of.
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
    selector: Selector<'database' | 'snapshot' | 'branch'>,
    opts?: {
      /**
       * Trace to associate the operation with.
       *
       * @default `null`
       */
      trace?: Trace | null | undefined;

      /**
       * Whether to emit a `StorageGetContentsEvent` when the contents of the
       * Resource have been retrieved.
       *
       * @default `true`
       */
      emit?: boolean | null | undefined;
    },
  ): Promise<ByteStream>;

  /**
   * Set the binary contents of a specific Resource.
   *
   * @param selector Selector of the Resource to set the contents of.
   * @param contents Contents of the Resource. Either raw binary data or a
   * reference to another Resource.
   * @param opts Options for setting the contents of the Resource.
   *
   * @example ```
   * // With contents from a `Uint8Array`.
   * const contents = await readFile('my-db.sqlite');
   * await storage.setContents({ type: 'database', id: 'my-db' }, contents);
   * ```
   *
   * @example ```
   * // With contents from a `ByteStream`.
   * const contents = await streamFile('my-db.sqlite');
   * await storage.setContents({ type: 'database', id: 'my-db' }, contents);
   * ```
   *
   * @example ```
   * // With contents from a `Selector`.
   * const source = new Selector({ type: 'database', id: 'source-db' });
   * await storage.setContents({ type: 'database', id: 'my-db' }, source);
   * ```
   *
   * @example ```
   * // With contents from a `Resource`.
   * const source = await storage.create({ type: 'database', id: 'source-db' }, new Uint8Array(8192));
   * await storage.setContents({ type: 'database', id: 'my-db' }, source);
   * ```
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
    selector: Selector<'database' | 'snapshot' | 'branch'>,
    contents: ByteStream | Uint8Array | Selector<'database' | 'snapshot' | 'branch'>,
    opts?: {
      /**
       * Trace to associate the operation with.
       *
       * @default `null`
       */
      trace?: Trace | null | undefined;

      /**
       * Whether to emit a `StorageSetContentsEvent` when the contents of
       * the Resource have been set.
       *
       * @default `true`
       */
      emit?: boolean | null | undefined;
    },
  ): Promise<void>;

  /**
   * Free up any resources associated with a Resource.
   *
   * This method returns a Promise, allowing the `Storage` implementation to
   * perform any outstanding operations or synchronizations before the Resource
   * is marked as freed.
   *
   * @param selector Selector of the Resource to free.
   * @param opts Options for freeing the Resource.
   *
   * @returns Promise resolving when the Resource has been freed.
   *
   * @emits `StorageFreeEvent` when the Resource has been freed.
   */
  public abstract free(
    selector: Selector,
    opts?: {
      /**
       * Trace to associate the operation with.
       *
       * @default `null`
       */
      trace?: Trace | null | undefined;

      /**
       * Whether to emit a `StorageFreeEvent` when the Resource has been
       * freed.
       *
       * @default `true`
       */
      emit?: boolean | null | undefined;
    },
  ): Promise<void>;

  /**
   * Delete a specific Resource.
   *
   * @param selector Selector of the Resource to delete.
   * @param opts Options for deleting the Resource.
   *
   * @returns Promise resolving when the Resource has been deleted.
   *
   * @throws `ResourceNotFoundError` if the Resource was not found.
   *
   * @emits `StorageDeleteEvent` when the Resource has been deleted.
   */
  public abstract delete(
    selector: Selector,
    opts?: {
      /**
       * Trace to associate the operation with.
       *
       * @default `null`
       */
      trace?: Trace | null | undefined;

      /**
       * Whether to emit a `StorageDeleteEvent` when the Resource has been
       * deleted.
       *
       * @default `true`
       */
      emit?: boolean | null | undefined;
    },
  ): Promise<void>;

  /**
   * Apply a Transaction to a specific Resource.
   *
   * @param selector Selector of the Resource to apply the Transaction to.
   * @param transaction Transaction to apply.
   * @param opts Options for applying the Transaction.
   *
   * @returns Promise resolving the results of the Transaction.
   *
   * @throws `ResourceNotFoundError` if the Resource was not found.
   * @throws `StatementPreparationError` if a Statement of the Transaction
   * could not be prepared.
   * @throws `StatementExecutionError` if a Statement of the Transaction
   * could not be executed.
   *
   * @emits `ResourceTransactionEvent` when the Transaction has been applied.
   */
  public abstract query<
    T extends ReadonlyArray<RowObject | RowValues> = ReadonlyArray<RowObject | RowValues>,
  >(
    selector: Selector<'database' | 'snapshot' | 'branch'>,
    transaction: Transaction,
    opts?: {
      /**
       * Trace to associate the operation with.
       *
       * @default `null`
       */
      trace?: Trace | null | undefined;

      /**
       * Whether to emit a `ResourceTransactionEvent` when the Resource has been
       * queried.
       *
       * @default `true`
       */
      emit?: boolean | null | undefined;
    },
  ): Promise<TransactionResult<T>>;
}
