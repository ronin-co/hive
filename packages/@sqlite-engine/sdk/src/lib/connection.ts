import type { ByteStream } from '@sqlite-engine/streams';
import type { Trace } from '@/lib/operation';
import type { Query, Row, StatementResult } from '@/lib/query';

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
  public abstract query: <T extends Array<Row>>(
    query: Query,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ) => Promise<StatementResult<T>>;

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
   * Get an MD5 hash of the Database binary contents.
   *
   * @returns Promise resolving to an MD5 hash of the Database binary contents.
   */
  public abstract getHash: () => Promise<string>;

  /**
   * Get the binary contents of the Database.
   *
   * @returns Promise resolving to the binary contents of the Database.
   */
  public abstract getContents: () => Promise<ByteStream>;
}
