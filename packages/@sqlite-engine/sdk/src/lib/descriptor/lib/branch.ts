import {
  DatabaseDescriptor,
  type DatabaseDescriptorInput,
  type SerializedDatabaseDescriptor,
} from '@/lib/descriptor';

export const BRANCH_IDENTIFIER_REGEX = /^db:(.+)\/br:(.+)$/;
export const BRANCH_PATH_REGEX = /^databases\/(.+)\/branches\/(.+)$/;

export type BranchDescriptorInput = {
  id: string;
  database: DatabaseDescriptorInput;
};

export type SerializedBranchDescriptor = {
  type: 'branch';
  id: string;
  database: SerializedDatabaseDescriptor;
};

export class BranchDescriptor {
  public static readonly type = 'branch' as const;

  /**
   * Type of the Descriptor allowing for comparison at runtime.
   */
  public readonly type = BranchDescriptor.type;

  /**
   * Unique identifier of the Branch within the boundary of its parent Database.
   */
  public readonly id: string;

  /**
   * Descriptor of the Database the Branch belongs to.
   */
  public readonly database: DatabaseDescriptor;

  constructor(input: BranchDescriptorInput) {
    this.id = input.id;
    this.database = new DatabaseDescriptor(input.database);
  }

  /**
   * Globally unique identifier of the Branch.
   */
  public get identifier(): string {
    return `db:${encodeURIComponent(this.database.id)}/br:${encodeURIComponent(this.id)}`;
  }

  /**
   * Path of the Branch.
   *
   * Primarily used by `Storage` implementations.
   */
  public get path(): string {
    return `databases/${encodeURIComponent(this.database.id)}/branches/${encodeURIComponent(this.id)}`;
  }

  /**
   * Readable name of the Branch.
   *
   * Primarily used during logging.
   */
  public get name(): string {
    return `branch \`${this.id}\` of database \`${this.database.id}\``;
  }

  /**
   * Combination of labels representing the Branch.
   *
   * Primarily used during logging.
   */
  public get labels(): Record<string, string | null> {
    return {
      resource_type: this.type,
      resource_database_id: this.database.id,
      resource_snapshot_id: null,
      resource_branch_id: this.id,
    };
  }

  /**
   * Serializes the `BranchDescriptor` into a plain object, primarily for
   * transfer over the network.
   *
   * @returns Object matching the `SerializedBranchDescriptor` type.
   */
  public readonly toJSON = (): SerializedBranchDescriptor => ({
    type: this.type,
    id: this.id,
    database: this.database.toJSON(),
  });

  /**
   * Deserialize a `BranchDescriptor.identifier` to a `BranchDescriptor`.
   *
   * @param identifier Globally unique identifier of the Branch as returned
   * by `BranchDescriptor.identifier`.
   *
   * @returns `BranchDescriptor` instance.
   */
  static fromIdentifier(identifier: string): BranchDescriptor {
    const match = identifier.match(BRANCH_IDENTIFIER_REGEX);

    const databaseId = match?.[1];
    const branchId = match?.[2];

    if (!(databaseId && branchId))
      throw new Error(
        `Invalid identifier format: Expected \`db:<database-id>/br:<branch-id>\`, received \`${identifier}\``,
      );

    return new BranchDescriptor({
      id: branchId,
      database: {
        id: databaseId,
      },
    });
  }

  /**
   * Deserialize a `BranchDescriptor.path` to a `BranchDescriptor`.
   *
   * @param path Path of the Branch as returned by `BranchDescriptor.path`.
   *
   * @returns `BranchDescriptor` instance.
   */
  static fromPath(path: string): BranchDescriptor {
    const match = path.match(BRANCH_PATH_REGEX);

    const databaseId = match?.[1];
    const branchId = match?.[2];

    if (!(databaseId && branchId))
      throw new Error(
        `Invalid path format: Expected \`databases/<database-id>/branches/<branch-id>\`, received \`${path}\``,
      );

    return new BranchDescriptor({
      id: branchId,
      database: {
        id: databaseId,
      },
    });
  }
}
