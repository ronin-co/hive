import type { Selector } from '@hive/sdk/selector';

export const getCapitalizedResourceType = (type: Selector['type']) =>
  type === 'namespace'
    ? 'Namespace'
    : type === 'database'
      ? 'Database'
      : type === 'snapshot'
        ? 'Snapshot'
        : 'Branch';

export const getCapitalizedResourceTypePlural = (type: Selector['type']) =>
  type === 'namespace'
    ? 'Namespaces'
    : type === 'database'
      ? 'Databases'
      : type === 'snapshot'
        ? 'Snapshots'
        : 'Branches';
