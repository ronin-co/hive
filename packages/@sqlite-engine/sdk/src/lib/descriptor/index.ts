import {
  BRANCH_IDENTIFIER_REGEX,
  BRANCH_PATH_REGEX,
  BranchDescriptor,
  type BranchDescriptorInput,
  type SerializedBranchDescriptor,
} from '@/lib/descriptor/lib/branch';
import {
  DATABASE_IDENTIFIER_REGEX,
  DATABASE_PATH_REGEX,
  DatabaseDescriptor,
  type DatabaseDescriptorInput,
  type SerializedDatabaseDescriptor,
} from '@/lib/descriptor/lib/database';
import {
  SNAPSHOT_IDENTIFIER_REGEX,
  SNAPSHOT_PATH_REGEX,
  type SerializedSnapshotDescriptor,
  SnapshotDescriptor,
  type SnapshotDescriptorInput,
} from '@/lib/descriptor/lib/snapshot';

export * from '@/lib/descriptor/lib/database';
export * from '@/lib/descriptor/lib/snapshot';
export * from '@/lib/descriptor/lib/branch';

export type ResourceDescriptorInput =
  | DatabaseDescriptorInput
  | SnapshotDescriptorInput
  | BranchDescriptorInput;

export type ResourceDescriptor =
  | DatabaseDescriptor
  | SnapshotDescriptor
  | BranchDescriptor;

export type SerializedResourceDescriptor =
  | SerializedDatabaseDescriptor
  | SerializedSnapshotDescriptor
  | SerializedBranchDescriptor;

/**
 * Utility to parse a `ResourceDescriptor` from a provided identifier.
 *
 * @param identifier Identifier of the Resource to parse.
 *
 * @returns `DatabaseDescriptor`, `SnapshotDescriptor` or `BranchDescriptor`
 * instance corresponding to the provided identifier.
 *
 * @throws `Error` if the provided identifier is not a valid identifier of a
 * `ResourceDescriptor`.
 */
export const getDescriptorFromIdentifier = (identifier: string): ResourceDescriptor => {
  let match: RegExpMatchArray | null;

  // Try matching a `BranchDescriptor` identifier.
  match = identifier.match(BRANCH_IDENTIFIER_REGEX);
  if (match?.[1] && match?.[2])
    return new BranchDescriptor({
      id: match[2],
      database: { id: match[1] },
    });

  // Try matching a `SnapshotDescriptor` identifier.
  match = identifier.match(SNAPSHOT_IDENTIFIER_REGEX);
  if (match?.[1] && match?.[2])
    return new SnapshotDescriptor({
      id: match[2],
      database: { id: match[1] },
    });

  // Try matching a `DatabaseDescriptor` identifier.
  match = identifier.match(DATABASE_IDENTIFIER_REGEX);
  if (match?.[1]) return new DatabaseDescriptor({ id: match[1] });

  throw new Error(`Invalid identifier format: \`${identifier}\``);
};

/**
 * Utility to parse a `ResourceDescriptor` from a provided path.
 *
 * @param path Path of the Resource to parse.
 *
 * @returns `DatabaseDescriptor`, `SnapshotDescriptor` or `BranchDescriptor`
 * instance corresponding to the provided path.
 *
 * @throws `Error` if the provided path is not a valid path of a
 * `ResourceDescriptor`.
 */
export const getDescriptorFromPath = (path: string): ResourceDescriptor => {
  let match: RegExpMatchArray | null;

  // Try matching a `BranchDescriptor` path.
  match = path.match(BRANCH_PATH_REGEX);
  if (match?.[1] && match?.[2])
    return new BranchDescriptor({
      id: match[2],
      database: { id: match[1] },
    });

  // Try matching a `SnapshotDescriptor` path.
  match = path.match(SNAPSHOT_PATH_REGEX);
  if (match?.[1] && match?.[2])
    return new SnapshotDescriptor({
      id: match[2],
      database: { id: match[1] },
    });

  // Try matching a `DatabaseDescriptor` path.
  match = path.match(DATABASE_PATH_REGEX);
  if (match?.[1]) return new DatabaseDescriptor({ id: match[1] });

  throw new Error(`Invalid path format: \`${path}\``);
};
