import type { Selector } from '@hive/sdk/selector';

export const RESOURCE_SINGULAR = new Map<Selector['type'], string>([
  ['namespace', 'Namespace'],
  ['database', 'Database'],
  ['branch', 'Branch'],
  ['snapshot', 'Snapshot'],
]);

export const RESOURCE_PLURAL = new Map<Selector['type'], string>([
  ['namespace', 'Namespaces'],
  ['database', 'Databases'],
  ['branch', 'Branches'],
  ['snapshot', 'Snapshots'],
]);
