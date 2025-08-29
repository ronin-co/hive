import type { ByteStream } from '@hive/streams';
import type { Trace } from '@/operation';
import type { RowObject, RowValues, Transaction, TransactionResult } from '@/transaction';

/**
 * A `Connection` wraps a runtime-specific implementation of an open
 * SQLite Database connection with additional functionality.
 */
export abstract class Connection {
  /**
   * Execute a Transaction against the SQLite database.
   *
   * @param transaction Transaction to execute against the SQLite database.
   * @param opts Options for executing the transaction.
   *
   * @returns Promise resolving the results of the Transaction.
   */
  public abstract query: <
    T extends ReadonlyArray<RowObject | RowValues> = ReadonlyArray<RowObject | RowValues>,
  >(
    transaction: Transaction,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ) => Promise<TransactionResult<T>>;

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
