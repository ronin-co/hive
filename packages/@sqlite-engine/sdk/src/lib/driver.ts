import type { Binding } from '@/lib/binding';
import type { Trace } from '@/lib/operation';
import type { Selector } from '@/lib/selector';

/**
 * A `Driver` is responsible for creating and managing local stateful `Binding`
 * instances for `Database`, `Snapshot` and `Branch` instances.
 */
export abstract class Driver {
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
   * Create a `Binding` instance for the requested Resource.
   *
   * @example ```ts
   * // `Binding` instance with contents persisted in-memory.
   *
   * const db = new DatabaseDescriptor({ id: 'small-database' });
   * const binary = await fetch('https://northwind.co/bin/10_000').then(res => res.arrayBuffer());
   *
   * const binding = await driver.bind(db, binary);
   * ```
   *
   * @example ```ts
   * // `Binding` instance with contents persisted on disk.
   *
   * const db = new DatabaseDescriptor({ id: 'big-database' });
   *
   * await fetch('https://northwind.co/bin/1_000_000')
   *   .then(res => res.arrayBuffer())
   *   .then(binary => writeFile(db.path, binary));
   *
   * const binding = await driver.bind(db, db.path);
   * ```
   *
   * @param selector Selector of the Resource to create a `Binding`
   * instance for.
   * @param contents Contents to initialize the `Binding` instance with.
   * Either a `Uint8Array`, if the binary contents of the Binding are managed
   * in-memory or a `string` representing the path to open the contents from.
   * @param opts Additional options for creating the `Binding` instance.
   *
   * @returns Promise resolving with a `Binding` instance for the Resource.
   */
  public abstract bind: (
    selector: Selector,
    contents: Uint8Array | string,
    opts: { disk?: boolean; trace?: Trace | null | undefined },
  ) => Promise<Binding>;
}
