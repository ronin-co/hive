import type { ByteStream } from '@hive/streams';
import type { Trace } from '@/lib/operation';
import type { Query, QueryResult, Row } from '@/lib/query';

/**
 * A `Connection` wraps a runtime-specific implementation of an open
 * SQLite Database connection with additional functionality.
 */
export abstract class Connection {
  /**
   * Execute a set of statements against the SQLite database and return
   * the results.
   *
   * @param query Query to execute against the SQLite database.
   * @param opts Options for executing the query.
   *
   * @returns Promise resolving an array of `StatementResult` objects, each
   * containing the statement that was executed and the rows returned by the
   * database after executing the statement.
   */
  public abstract query: <T extends ReadonlyArray<Row> = ReadonlyArray<Row>>(
    query: Query,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ) => Promise<QueryResult<T>>;

  /**
   * Close the `Connection` instance.
   *
   * @param opts Options for closing the `Connection` instance.
   *
   * @returns Promise resolving when the `Connection` instance has been closed.
   */
  public abstract close: (opts?: {
    trace?: Trace | null | undefined;
  }) => Promise<Connection>;

  /**
   * Get the size of the Database binary contents in bytes.
   *
   * @returns Promise resolving to the size of the Database binary contents
   * in bytes.
   */
  public abstract getSize: () => Promise<number>;

  /**
   * Get the binary contents of the Database.
   *
   * @returns Promise resolving to the binary contents of the Database.
   */
  public abstract getContents: () => Promise<ByteStream>;
}
