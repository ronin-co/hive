import type { Branch } from '@/lib/resource/lib/branch';
import type { Database } from '@/lib/resource/lib/database';
import type { Snapshot } from '@/lib/resource/lib/snapshot';

export * from '@/lib/resource/lib/database';
export * from '@/lib/resource/lib/snapshot';
export * from '@/lib/resource/lib/branch';

export type ResourceMetadata = Record<string, string | number | boolean | null>;

export type Resource = Database | Snapshot | Branch;
