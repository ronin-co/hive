import type { Database, DatabaseMetadata } from '@/lib/database';
import type { Namespace, NamespaceMetadata } from '@/lib/namespace';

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
  : Omit<DatabaseMetadata, 'size'>;

export type ReturnedMetadataFor<S extends Selector> = S['type'] extends 'namespace'
  ? NamespaceMetadata
  : DatabaseMetadata;

export type SelectorInput<T extends ResourceType = ResourceType> = {
  type: T;
  id: string;
  parent?: Selector<ResourceType> | SelectorInput<ResourceType> | null | undefined;
};

export interface SerializedSelector {
  type: ResourceType;
  id: string;
  parent: SerializedSelector | null;
}

export class Selector<T extends ResourceType = ResourceType> {
  /**
   * Type of the Resource.
   */
  public readonly type: T;

  /**
   * Unique identifier of the Resource.
   */
  public readonly id: string;

  /**
   * Key of the Resource, containing its parents and hierarchy.
   *
   * @example
   * ```
   * const db = new Selector({ type: 'database', id: 'main' });
   * // key = db:main
   *
   * const snapshot = new Selector({ type: 'snapshot', id: 'snapshot-1', parent: db });
   * // key = db:main/sn:snapshot-1
   *
   * new Selector({ type: 'snapshot', id: 'nested-snapshot-1', parent: snapshot });
   * // key = db:main/sn:snapshot-1/sn:nested-snapshot-1
   *
   * const branch = new Selector({ type: 'branch', id: 'branch-1', parent: db });
   * // key = db:main/br:branch-1
   *
   * new Selector({ type: 'branch', id: 'nested-branch-1', parent: branch });
   * // key = db:main/br:branch-1/br:nested-branch-1
   * ```
   */
  public readonly key: string;

  /**
   * Path of the Resource, containing its parents and hierarchy.
   *
   * @example
   * ```
   * const db = new Selector({ type: 'database', id: 'main' });
   * // path = databases/main
   *
   * const snapshot = new Selector({ type: 'snapshot', id: 'snapshot-1', parent: db });
   * // path = databases/main/snapshots/snapshot-1
   *
   * new Selector({ type: 'snapshot', id: 'nested-snapshot-1', parent: snapshot });
   * // path = databases/main/snapshots/snapshot-1/snapshots/nested-snapshot-1
   *
   * const branch = new Selector({ type: 'branch', id: 'branch-1', parent: db });
   * // path = databases/main/branches/branch-1
   *
   * new Selector({ type: 'branch', id: 'nested-branch-1', parent: branch });
   * // path = databases/main/branches/branch-1/branches/nested-branch-1
   * ```
   */
  public readonly path: string;

  /**
   * Name of the Resource.
   */
  public readonly name: string;

  constructor(input: SelectorInput<T>) {
    this.type = input.type;
    this.id = input.id;

    const parent = input.parent
      ? input.parent instanceof Selector
        ? input.parent
        : new Selector(input.parent)
      : null;

    this.key = parent
      ? `${parent.key}/${TYPE_TO_ABBREVIATION.get(this.type)}:${encodeURIComponent(this.id)}`
      : `${TYPE_TO_ABBREVIATION.get(this.type)}:${encodeURIComponent(this.id)}`;

    this.path = parent
      ? `${parent.path}/${PATH_SEGMENTS.get(this.type)}/${encodeURIComponent(this.id)}`
      : `${PATH_SEGMENTS.get(this.type)}/${encodeURIComponent(this.id)}`;

    this.name = `${this.type} \`${this.id}\`${parent ? ` (of ${parent.name})` : ''}`;
  }

  /**
   * Create a `Selector` instance from the given key.
   *
   * @param key Key of another `Selector` instance.
   *
   * @returns `Selector` instance containing its chain of parents.
   *
   * @throws `Error` if the provided key is invalid.
   */
  public static fromKey = <T extends ResourceType = ResourceType>(
    key: string,
  ): Selector<T> => {
    const segments = key.split('/');
    if (segments.length === 0) throw new Error(`Unable to parse key \`${key}\`.`);

    let current: Selector | null = null;

    for (const segment of segments) {
      const [abbreviatedType, encodedId] = segment.split(':');

      if (!(abbreviatedType && encodedId))
        throw new Error(`Unable to parse key \`${key}\`.`);

      const type = ABBREVIATION_TO_TYPE.get(abbreviatedType as AbbreviatedResourceType);
      if (!type) throw new Error(`Unable to parse key \`${key}\`.`);

      const id = decodeURIComponent(encodedId);

      current = new Selector({ type, id, parent: current });
    }

    return current! as Selector<T>;
  };

  public get parent(): Selector<T> | null {
    const parent = this.key.split('/').slice(0, -1).join('/');
    if (!parent) return null;

    return Selector.fromKey(parent);
  }

  /**
   * Serialized representation of the Selector.
   */
  public readonly toJSON = (): SerializedSelector => ({
    type: this.type,
    id: this.id,
    parent: this.parent?.toJSON() ?? null,
  });
}
