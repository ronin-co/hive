import {
  DatabaseDescriptor,
  type DatabaseDescriptorInput,
  type SerializedDatabaseDescriptor,
} from '@/lib/descriptor';

export const SNAPSHOT_IDENTIFIER_REGEX = /^db:(.+)\/sn:(.+)$/;
export const SNAPSHOT_PATH_REGEX = /^databases\/(.+)\/snapshots\/(.+)$/;

export type SnapshotDescriptorInput = {
  id: string;
  database: DatabaseDescriptorInput;
};

export type SerializedSnapshotDescriptor = {
  type: 'snapshot';
  id: string;
  database: SerializedDatabaseDescriptor;
};

export class SnapshotDescriptor {
  public static readonly type = 'snapshot' as const;

  /**
   * Type of the Descriptor allowing for comparison at runtime.
   */
  public readonly type = SnapshotDescriptor.type;

  /**
   * Unique identifier of the Snapshot within the boundary of its parent Database.
   */
  public readonly id: string;

  /**
   * Descriptor of the Database the Snapshot belongs to.
   */
  public readonly database: DatabaseDescriptor;

  constructor(input: SnapshotDescriptorInput) {
    this.id = input.id;
    this.database = new DatabaseDescriptor(input.database);
  }

  /**
   * Globally unique identifier of the Snapshot.
   */
  public get identifier(): string {
    return `db:${encodeURIComponent(this.database.id)}/sn:${encodeURIComponent(this.id)}`;
  }

  /**
   * Path of the Snapshot.
   *
   * Primarily used by `Storage` implementations.
   */
  public get path(): string {
    return `databases/${encodeURIComponent(this.database.id)}/snapshots/${encodeURIComponent(this.id)}`;
  }

  /**
   * Readable name of the Snapshot.
   *
   * Primarily used during logging.
   */
  public get name(): string {
    return `snapshot \`${this.id}\` of database \`${this.database.id}\``;
  }

  /**
   * Combination of labels representing the Snapshot.
   *
   * Primarily used during logging.
   */
  public get labels(): Record<string, string | null> {
    return {
      resource_type: this.type,
      resource_database_id: this.database.id,
      resource_snapshot_id: this.id,
      resource_branch_id: null,
    };
  }

  /**
   * Serializes the `SnapshotDescriptor` into a plain object, primarily for
   * transfer over the network.
   *
   * @returns Object matching the `SerializedSnapshotDescriptor` type.
   */
  public readonly toJSON = (): SerializedSnapshotDescriptor => ({
    type: this.type,
    id: this.id,
    database: this.database.toJSON(),
  });

  /**
   * Deserialize a `SnapshotDescriptor.identifier` to a `SnapshotDescriptor`.
   *
   * @param identifier Globally unique identifier of the Snapshot as returned
   * by `SnapshotDescriptor.identifier`.
   *
   * @returns `SnapshotDescriptor` instance.
   */
  static fromIdentifier(identifier: string): SnapshotDescriptor {
    const match = identifier.match(SNAPSHOT_IDENTIFIER_REGEX);

    const databaseId = match?.[1];
    const snapshotId = match?.[2];

    if (!(databaseId && snapshotId))
      throw new Error(
        `Invalid identifier format: Expected \`db:<database-id>/sn:<snapshot-id>\`, received \`${identifier}\``,
      );

    return new SnapshotDescriptor({
      id: snapshotId,
      database: {
        id: databaseId,
      },
    });
  }

  /**
   * Deserialize a `SnapshotDescriptor.path` to a `SnapshotDescriptor`.
   *
   * @param path Path of the Snapshot as returned by `SnapshotDescriptor.path`.
   *
   * @returns `SnapshotDescriptor` instance.
   */
  static fromPath(path: string): SnapshotDescriptor {
    const match = path.match(SNAPSHOT_PATH_REGEX);

    const databaseId = match?.[1];
    const snapshotId = match?.[2];

    if (!(databaseId && snapshotId))
      throw new Error(
        `Invalid path format: Expected \`databases/<database-id>/snapshots/<snapshot-id>\`, received \`${path}\``,
      );

    return new SnapshotDescriptor({
      id: snapshotId,
      database: {
        id: databaseId,
      },
    });
  }
}
