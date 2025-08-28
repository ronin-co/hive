/**
 * Minimal interface required for a logger.
 *
 * Natively accepts `console`, `pino`, `consola`, and others.
 */
export abstract class Logger {
  /**
   * Log a message at the `debug` level.
   *
   * @param message Message to log.
   * @param args Optional arguments to be printed.
   */

  // biome-ignore lint/suspicious/noExplicitAny: Matching `console.debug` signature
  public abstract debug(message?: any, ...args: Array<any>): void;

  /**
   * Log a message at the `info` level.
   *
   * @param message Message to log.
   * @param args Optional arguments to be printed.
   */
  // biome-ignore lint/suspicious/noExplicitAny: Matching `console.info` signature
  public abstract info(message?: any, ...args: Array<any>): void;

  /**
   * Log a message at the `warn` level.
   *
   * @param message Message to log.
   * @param args Optional arguments to be printed.
   */
  // biome-ignore lint/suspicious/noExplicitAny: Matching `console.warn` signature
  public abstract warn(message?: any, ...args: Array<any>): void;

  /**
   * Log a message at the `error` level.
   *
   * @param message Message to log.
   * @param args Optional arguments to be printed.
   */
  // biome-ignore lint/suspicious/noExplicitAny: Matching `console.error` signature
  public abstract error(message?: any, ...args: Array<any>): void;
}
