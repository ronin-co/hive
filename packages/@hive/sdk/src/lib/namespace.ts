import { ResourceNotInitializedError } from '@/lib/errors/lib/resource';
import type { Trace } from '@/lib/operation';
import { Selector, type SelectorInput } from '@/lib/selector';
import type { Storage } from '@/lib/storage';

export type NamespaceMetadata = Record<string, string | number | boolean | null>;

export type NamespaceConfig = Omit<SelectorInput, 'type' | 'id'> & {
  /**
   * Unique identifier of the Namespace within the scope of its parent.
   *
   * @default `'main'`
   */
  id?: string | null | undefined;

  /**
   * Parent of the Namespace.
   *
   * @default `null`
   */
  parent?: Selector['key'] | Selector<'namespace'> | null | undefined;

  /**
   * `Storage` instance to use for persisting the Namespace.
   *
   * If not passed, the Namespace must be initialized by passing it to either
   * `hive.create()` or `hive.get()`.
   *
   * @default `null`
   */
  storage?: Storage | null | undefined;
};

export class Namespace extends Selector<'namespace'> {
  /**
   * `Storage` instance to use for persisting the Namespace.
   *
   * If not set, the Namespace must be initialized by passing it to either
   * `hive.create()` or `hive.get()`.
   */
  public storage: Storage | null = null;

  constructor(config?: NamespaceConfig | null | undefined) {
    super({
      type: 'namespace',
      id: config?.id ?? crypto.randomUUID(),
      parent: config?.parent ?? null,
    });

    this.storage = config?.storage ?? null;
  }

  /**
   * Get the metadata stored for the Namespace.
   *
   * @param opts Options for getting the metadata stored for the Namespace.
   *
   * @returns Promise resolving with the metadata stored for the Namespace.
   *
   * @throws `ResourceNotFoundError` if the Namespace was not found.
   * @throws `ResourceNotInitializedError` if the Namespace is not initialized.
   * To initialize the Namespace, pass it to either `hive.create()` or `hive.get()`.
   */
  public readonly getMetadata = (opts?: {
    /**
     * Trace to associate the operation with.
     *
     * @default `null`
     */
    trace?: Trace | null | undefined;
  }): Promise<NamespaceMetadata> => {
    if (!this.storage) throw new ResourceNotInitializedError(this);

    return this.storage.getMetadata(this, { trace: opts?.trace });
  };

  /**
   * Update the metadata stored for the Namespace.
   *
   * @param metadata Metadata to store.
   * @param opts Options for storing the metadata of the Namespace.
   *
   * @returns Promise resolving when the metadata of the Namespace has
   * been stored.
   *
   * @throws `ResourceNotFoundError` if the Namespace was not found.
   * @throws `ResourceNotInitializedError` if the Namespace is not initialized.
   * To initialize the Namespace, pass it to either `hive.create()` or `hive.get()`.
   */
  public readonly setMetadata = (
    metadata: NamespaceMetadata,
    opts?: {
      /**
       * Trace to associate the operation with.
       *
       * @default `null`
       */
      trace?: Trace | null | undefined;
    },
  ): Promise<NamespaceMetadata> => {
    if (!this.storage) throw new ResourceNotInitializedError(this);

    return this.storage.setMetadata(this as Selector<'namespace'>, metadata, {
      trace: opts?.trace,
    }) as Promise<NamespaceMetadata>;
  };
}
