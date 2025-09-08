import type { Database, DatabaseMetadata } from '@/database';
import { InvalidSelectorKeyError } from '@/errors';
import type { Namespace, NamespaceMetadata } from '@/namespace';

export const RESOURCE_TYPES = [
  {
    name: 'namespace',
    abbreviation: 'ns',
    path: 'namespaces',
  },
  {
    name: 'database',
    abbreviation: 'db',
    path: 'databases',
  },
  {
    name: 'snapshot',
    abbreviation: 'sn',
    path: 'snapshots',
  },
  {
    name: 'branch',
    abbreviation: 'br',
    path: 'branches',
  },
] as const;

/**
 * Regular expression used to validate the legitimacy of a key provided to a
 * `Selector` constructor.
 *
 * It validates if a key is both in the correct format and shape as well as the
 * following hierarchy:
 *
 * a) Only Namespaces and Databases can exist on the root level.
 * b) Namespaces can only have other Namespaces or Databases as children.
 * c) Databases can only have Snapshots or Branches as children.
 * d) Snapshots and Branches can both neither have any children.
 *
 * @example
 * ```
 * const key = 'ns:my-namespace/ns:child-namespace/db:main/sn:snapshot-1';
 * ```
 *
 * @example
 * ```
 * const key = 'ns:my-namespace/db:main/sn:snapshot-1';
 * ```
 *
 * @example
 * ```
 * const key = 'db:main/br:branch-1';
 * ```
 */
export const SELECTOR_KEY_REGEX =
  /^(?:ns:[^/]+(?:\/ns:[^/]+)*(?:\/db:[^/]+(?:\/(?:sn|br):[^/]+)?)?|db:[^/]+(?:\/(?:sn|br):[^/]+)?)$/;

/**
 * Regular expression used to extract the key of the parent of the Resource
 * addressed with the provided key.
 *
 * @example
 * ```
 * const key = 'ns:my-namespace';
 *
 * // parent: null
 * ```
 *
 * @example
 * ```
 * const key = 'ns:my-namespace/db:main';
 *
 * // parent: 'ns:my-namespace'
 * ```
 *
 * @example
 * ```
 * const key = 'ns:my-namespace/db:main/sn:snapshot-1';
 *
 * // parent: 'ns:my-namespace/db:main'
 * ```
 */
export const SELECTOR_PARENT_KEY_REGEX = /^(?<parent>.+)\/(?:ns|db|sn|br):[^/]+$/;

/**
 * Regular expression to extract the `type` and `id` of the Resource addressed
 * with the provided key.
 *
 * @example
 * ```
 * const key = 'ns:my-namespace';
 *
 * // type = 'ns'
 * // id = 'my-namespace'
 * ```
 *
 * @example
 * ```
 * const key = 'ns:my-namespace/db:main';
 *
 * // type = 'db'
 * // id = 'main'
 * ```
 *
 * @example
 * ```
 * const key = 'ns:my-namespace/db:main/sn:snapshot-1';
 *
 * // type = 'sn'
 * // id = 'snapshot-1'
 * ```
 *
 */
export const SELECTOR_DETAILS_REGEX = /^(?:.*\/)?(?<type>ns|db|sn|br):(?<id>[^/]+)$/;

export type ResourceType = (typeof RESOURCE_TYPES)[number]['name'];
export type AbbreviatedResourceType = (typeof RESOURCE_TYPES)[number]['abbreviation'];

const TYPE_TO_ABBREVIATION: Map<ResourceType, AbbreviatedResourceType> = new Map(
  RESOURCE_TYPES.map((type) => [type.name, type.abbreviation]),
);

const ABBREVIATION_TO_TYPE: Map<AbbreviatedResourceType, ResourceType> = new Map(
  RESOURCE_TYPES.map((type) => [type.abbreviation, type.name]),
);

const PATH_SEGMENTS: Map<ResourceType, string> = new Map(
  RESOURCE_TYPES.map((type) => [type.name, type.path]),
);

export type InstanceFor<S extends Selector> = S['type'] extends 'namespace'
  ? Namespace
  : S['type'] extends 'snapshot'
    ? Database<'snapshot'>
    : S['type'] extends 'branch'
      ? Database<'branch'>
      : Database<'database'>;

export type MetadataFor<S extends Selector> = S['type'] extends 'namespace'
  ? NamespaceMetadata
  : DatabaseMetadata;

export type SerializedMetadataFor<S extends Selector> = Omit<
  S['type'] extends 'namespace' ? NamespaceMetadata : DatabaseMetadata,
  'indexedAt' | 'createdAt' | 'modifiedAt'
> & {
  indexedAt: string;
  createdAt: string | null;
  modifiedAt: string | null;
};

export const serializeMetadata = <S extends Selector>(
  metadata: MetadataFor<S>,
): SerializedMetadataFor<S> =>
  ({
    ...metadata,
    indexedAt: metadata.indexedAt.toISOString(),
    createdAt: metadata.createdAt?.toISOString() ?? null,
    modifiedAt: metadata.modifiedAt?.toISOString() ?? null,
  }) satisfies SerializedMetadataFor<S>;

export const deserializeMetadata = <S extends Selector>(
  metadata: SerializedMetadataFor<S>,
): MetadataFor<S> => {
  return {
    ...(metadata as unknown as Omit<
      MetadataFor<S>,
      'indexedAt' | 'createdAt' | 'modifiedAt'
    >),
    indexedAt: new Date(metadata.indexedAt),
    createdAt: metadata.createdAt ? new Date(metadata.createdAt) : null,
    modifiedAt: metadata.modifiedAt ? new Date(metadata.modifiedAt) : null,
  } as MetadataFor<S>;
};

export type SelectorInput<T extends ResourceType = ResourceType> =
  | Selector['key']
  | {
      type: T;
      id: string;
      parent?: Selector['key'] | Selector<ResourceType> | null | undefined;
    };

export class Selector<T extends ResourceType = ResourceType> {
  /**
   * Key of the Resource, containing its type, id and the key of a
   * potential parent Resource.
   *
   * @example
   * ```
   * const db = new Selector({ type: 'database', id: 'main' });
   * // => db:main
   *
   * const snapshot = new Selector({ type: 'snapshot', id: 'snapshot-1', parent: db });
   * // => db:main/sn:snapshot-1
   *
   * new Selector({ type: 'snapshot', id: 'nested-snapshot-1', parent: snapshot });
   * // => db:main/sn:snapshot-1/sn:nested-snapshot-1
   *
   * const branch = new Selector({ type: 'branch', id: 'branch-1', parent: db });
   * // => db:main/br:branch-1
   *
   * new Selector({ type: 'branch', id: 'nested-branch-1', parent: branch });
   * // => db:main/br:branch-1/br:nested-branch-1
   * ```
   */
  public readonly key: string;

  private readonly cached: {
    id: string | null;
    type: T | null;
    parent: Selector<ResourceType> | null;
    name: string | null;
    path: string | null;
  };

  constructor(input: SelectorInput<T>) {
    this.key =
      typeof input === 'string'
        ? input
        : `${input.parent ? (typeof input.parent === 'string' ? `${input.parent}/` : `${input.parent.key}/`) : ''}${TYPE_TO_ABBREVIATION.get(input.type)}:${encodeURIComponent(input.id)}`;

    this.cached = {
      id: null,
      type: null,
      parent: null,
      name: null,
      path: null,
    };

    // Validate the provided key.
    if (!SELECTOR_KEY_REGEX.test(this.key)) throw new InvalidSelectorKeyError(this.key);
  }

  public get id(): string {
    this.cached.id ??= this.key.match(SELECTOR_DETAILS_REGEX)?.groups?.id ?? '';

    return this.cached.id;
  }

  public get type(): T {
    this.cached.type ??= ABBREVIATION_TO_TYPE.get(
      this.key.match(SELECTOR_DETAILS_REGEX)?.groups?.type as AbbreviatedResourceType,
    ) as T;

    return this.cached.type;
  }

  public get parent(): Selector<ResourceType> | null {
    const match = this.key.match(SELECTOR_PARENT_KEY_REGEX)?.groups?.parent ?? null;

    this.cached.parent ??= match ? new Selector(match) : null;

    return this.cached.parent;
  }

  public get name(): string {
    this.cached.name ??= `${this.type.charAt(0).toUpperCase() + this.type.slice(1)} \`${this.id}\`${this.parent ? ` of ${this.parent.name}` : ''}`;

    return this.cached.name;
  }

  public get path(): string {
    this.cached.path ??= `${this.parent ? `${this.parent.path}/` : ''}${PATH_SEGMENTS.get(this.type)}/${encodeURIComponent(this.id)}`;

    return this.cached.path;
  }
}
