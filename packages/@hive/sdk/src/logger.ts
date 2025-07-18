export const LogLevel = {
  DEBUG: 0,
  INFO: 1,
  WARN: 3,
  ERROR: 4,
} as const;

export type LogLevel = (typeof LogLevel)[keyof typeof LogLevel];

export type LogPayload = {
  /**
   * Indexed key-value pairs to use for log filtering and grouping.
   */
  labels: Record<string, string | null>;

  /**
   * Arbitrary key-value pairs to include in the log message.
   */
  metadata: Record<string, string | null>;
};

/**
 * A `Logger` is responsible for accepting log messages and processing them
 * in a way that is suitable for the current environment.
 */
export abstract class Logger {
  /**
   * Log a message at the `debug` level.
   *
   * @param msg Message to log.
   * @param payload Payload containing log message labels and metadata.
   */
  public abstract debug(msg: string, payload: LogPayload): void;

  /**
   * Log a message at the `info` level.
   *
   * @param msg Message to log.
   * @param payload Payload containing log message labels and metadata.
   */
  public abstract info(msg: string, payload: LogPayload): void;

  /**
   * Log a message at the `warn` level.
   *
   * @param msg Message to log.
   * @param payload Payload containing log message labels and metadata.
   */
  public abstract warn(msg: string, payload: LogPayload): void;

  /**
   * Log a message at the `error` level.
   *
   * @param msg Message to log.
   * @param payload Payload containing log message labels and metadata.
   */
  public abstract error(msg: string, payload: LogPayload): void;
}
