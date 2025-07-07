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
   * `Storage` instance managing the Namespace.
   */
  storage: Storage;
};

export class Namespace extends Selector<'namespace'> {
  /**
   * `Storage` instance managing the Namespace.
   */
  private readonly storage: Storage;

  constructor(config: NamespaceConfig) {
    super({
      type: 'namespace',
      id: config.id ?? crypto.randomUUID(),
      parent: config.parent ?? null,
    });

    this.storage = config.storage;
  }

  /**
   * Get the metadata stored for the Namespace.
   *
   * @param opts Options for getting the metadata stored for the Namespace.
   *
   * @returns Promise resolving with the metadata stored for the Namespace.
   *
   * @throws `ResourceNotFoundError` if the Namespace was not found.
   */
  public readonly getMetadata = (opts?: {
    /**
     * Trace to associate the operation with.
     *
     * @default `null`
     */
    trace?: Trace | null | undefined;
  }): Promise<NamespaceMetadata> =>
    this.storage.getMetadata(this, { trace: opts?.trace });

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
  ): Promise<NamespaceMetadata> =>
    this.storage.setMetadata(this as Selector<'namespace'>, metadata, {
      trace: opts?.trace,
    }) as Promise<NamespaceMetadata>;
}
