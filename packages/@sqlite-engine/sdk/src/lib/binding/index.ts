import type { Trace } from '@/lib/operation';
import type { Query, Row, StatementResult } from '@/lib/query';

/**
 * A `Binding` is an object that represents a connection to a specific
 * Resource, allowing to perform various operations on the Resource.
 */
export abstract class Binding {
  /**
   * Get the size of the binary contents of the SQLite database in bytes.
   *
   * @param opts Options for getting the size.
   *
   * @returns Promise resolving the size of the binary contents of the SQLite
   * database in bytes.
   */
  public abstract getSize: (opts?: {
    trace?: Trace | null | undefined;
  }) => Promise<number>;

  /**
   * Get a hash of the binary contents of the SQLite database.
   *
   * @param opts Options for getting the hash.
   *
   * @returns Promise resolving the hash of the binary contents of the
   * SQLite database.
   */
  public abstract getHash: (opts?: {
    trace?: Trace | null | undefined;
  }) => Promise<string>;

  /**
   * Get the binary contents of the SQLite database.
   *
   * @param opts Options for getting the contents.
   *
   * @returns Promise resolving a `Uint8Array` containing the binary contents
   * of the SQLite database.
   */
  public abstract getContents: (opts?: {
    trace?: Trace | null | undefined;
  }) => Promise<Uint8Array>;

  /**
   * Replace the binary contents of the SQLite database.
   *
   * @param contents `Uint8Array` containing the new binary contents of the
   * SQLite database.
   * @param opts Options for replacing the contents.
   *
   * @returns Promise resolving the updated Database Binding.
   *
   * @throws `InvalidBinaryContentsError` if the provided contents are invalid.
   */
  public abstract setContents: (
    contents: Uint8Array,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ) => Promise<Binding>;

  /**
   * Execute a set of statements against the SQLite database and return
   * the results.
   *
   * @param query Query to execute.
   * @param opts Options for querying the Resource.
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
   * Close the `Binding` instance.
   *
   * @param opts Options for closing the `Binding` instance.
   *
   * @returns Promise resolving when the `Binding` instance has been closed.
   */
  public abstract close: (opts?: {
    trace?: Trace | null | undefined;
  }) => Promise<Binding>;
}
