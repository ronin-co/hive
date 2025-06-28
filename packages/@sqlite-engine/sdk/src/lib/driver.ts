import type { Connection } from '@/lib/connection';
import type { Trace } from '@/lib/operation';

/**
 * A `Driver` wraps a runtime-specific implementation of SQLite.
 */
export abstract class Driver {
  /**
   * Boolean indicating whether the `Driver` implementation has access to the
   * file-system of the host machine.
   */
  public abstract readonly fs: boolean | null | undefined;

  /**
   * Start the `Driver` instance.
   *
   * @param opts Options for starting the `Driver` instance.
   *
   * @returns Promise resolving the `Driver` instance.
   *
   * @throws `Error` if an error prevents the `Driver` from starting.
   */
  public abstract start(opts?: {
    trace?: Trace | null | undefined;
  }): Promise<Driver>;

  /**
   * Stop the `Driver` instance and clean up any resources it is managing.
   *
   * @param opts Options for stopping the `Driver` instance.
   *
   * @returns Promise resolving the `Driver` instance.
   *
   * @throws `Error` if an error prevents the `Driver` from stopping.
   */
  public abstract stop(opts?: {
    trace?: Trace | null | undefined;
  }): Promise<Driver>;

  /**
   * Open a `Connection` for an SQLite Database.
   *
   * @example ```ts
   * // In-memory SQLite Database.
   * const db = await driver.open(<Uint8Array>);
   * ```
   *
   * @example ```ts
   * // SQLite Database persisted on disk.
   * const db = await driver.open(db.path);
   * ```
   *
   * @param contents Contents to open the `Connection` instance with.
   * @param opts Additional options for creating the `Connection` instance.
   *
   * @returns Promise resolving a `Connection` instance.
   *
   * @throws `Error` if the provided binary contents are not a valid
   * SQLite Database.
   *
   * @throws `Error` if no Database is found at the specified path.
   */
  public abstract open: (
    contents: Uint8Array | string,
    opts?: {
      trace?: Trace | null | undefined;
    },
  ) => Promise<Connection>;
}
