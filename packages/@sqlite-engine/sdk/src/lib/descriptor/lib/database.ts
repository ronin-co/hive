export const DATABASE_IDENTIFIER_REGEX = /^db:(.+)$/;
export const DATABASE_PATH_REGEX = /^databases\/(.+)$/;

export type DatabaseDescriptorInput = {
  id: string;
};

export type SerializedDatabaseDescriptor = {
  type: 'database';
  id: string;
};

export class DatabaseDescriptor {
  public static readonly type = 'database' as const;

  /**
   * Type of the Descriptor allowing for comparison at runtime.
   */
  public readonly type = DatabaseDescriptor.type;

  /**
   * Unique identifier of the Database.
   */
  public readonly id: string;

  constructor(input: DatabaseDescriptorInput) {
    this.id = input.id;
  }

  /**
   * Globally unique identifier of the Database.
   */
  public get identifier(): string {
    return `db:${encodeURIComponent(this.id)}`;
  }

  /**
   * Path of the Database.
   *
   * Primarily used by `Storage` implementations.
   */
  public get path(): string {
    return `databases/${encodeURIComponent(this.id)}`;
  }

  /**
   * Readable name of the Database.
   *
   * Primarily used during logging.
   */
  public get name(): string {
    return `database \`${this.id}\``;
  }

  /**
   * Combination of labels representing the Database.
   *
   * Primarily used during logging.
   */
  public get labels(): Record<string, string | null> {
    return {
      resource_type: this.type,
      resource_database_id: this.id,
      resource_snapshot_id: null,
      resource_branch_id: null,
    };
  }

  /**
   * Serializes the `DatabaseDescriptor` into a plain object, primarily for
   * transfer over the network.
   *
   * @returns Object matching the `SerializedDatabaseDescriptor` type.
   */
  public readonly toJSON = (): SerializedDatabaseDescriptor => ({
    type: this.type,
    id: this.id,
  });

  /**
   * Deserialize a `DatabaseDescriptor.identifier` to a `DatabaseDescriptor`.
   *
   * @param identifier Globally unique identifier of the Database as returned
   * by `DatabaseDescriptor.identifier`.
   *
   * @returns `DatabaseDescriptor` instance.
   */
  static fromIdentifier(identifier: string): DatabaseDescriptor {
    const match = identifier.match(DATABASE_IDENTIFIER_REGEX);

    const databaseId = match?.[1];
    if (!databaseId)
      throw new Error(
        `Invalid identifier format: Expected \`db:<database-id>\`, received \`${identifier}\``,
      );

    return new DatabaseDescriptor({ id: databaseId });
  }

  /**
   * Deserialize a `DatabaseDescriptor.path` to a `DatabaseDescriptor`.
   *
   * @param path Path of the Database as returned by `DatabaseDescriptor.path`.
   *
   * @returns `DatabaseDescriptor` instance.
   */
  static fromPath(path: string): DatabaseDescriptor {
    const match = path.match(DATABASE_PATH_REGEX);

    const databaseId = match?.[1];
    if (!databaseId)
      throw new Error(
        `Invalid path format: Expected \`databases/<database-id>\`, received \`${path}\``,
      );

    return new DatabaseDescriptor({ id: databaseId });
  }
}
