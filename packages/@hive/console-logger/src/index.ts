import { Logger, LogLevel, type LogPayload } from '@hive/sdk/logger';

export type ConsoleLoggerConfig = {
  /**
   * Optional default labels to prepend to all log messages.
   *
   * @default null
   */
  labels?: Record<string, string> | null | undefined;

  /**
   * Optional minimum log level to display.
   *
   * @default LogLevel.INFO
   */
  min?: LogLevel | null | undefined;
};

export class ConsoleLogger extends Logger {
  /**
   * Optional default labels to prepend to all log messages.
   */
  private readonly labels: Record<string, string> | null;

  /**
   * Minimum log level to display.
   */
  private readonly min: LogLevel;

  constructor(config?: ConsoleLoggerConfig) {
    super();

    this.labels = config?.labels ?? null;
    this.min = config?.min ?? LogLevel.INFO;
  }

  public readonly debug = (msg: string, payload: LogPayload) => {
    if (this.min <= LogLevel.DEBUG)
      console.debug(
        [
          'level=debug',
          `ts=${Date.now()}`,
          ...(this.labels
            ? Object.entries(this.labels).map(([k, v]) => `${k}=${v}`)
            : []),
          ...Object.entries(payload.metadata).map(([k, v]) => `${k}=${v}`),
          ...Object.entries(payload.labels).map(([k, v]) => `${k}=${v}`),
          `msg=${msg}`,
        ].join(' '),
      );
  };

  public readonly info = (msg: string, payload: LogPayload) => {
    if (this.min <= LogLevel.INFO)
      console.info(
        [
          'level=info',
          `ts=${Date.now()}`,
          ...(this.labels
            ? Object.entries(this.labels).map(([k, v]) => `${k}=${v}`)
            : []),
          ...Object.entries(payload.metadata).map(([k, v]) => `${k}=${v}`),
          ...Object.entries(payload.labels).map(([k, v]) => `${k}=${v}`),
          `msg=${msg}`,
        ].join(' '),
      );
  };

  public readonly warn = (msg: string, payload: LogPayload) => {
    if (this.min <= LogLevel.WARN)
      console.warn(
        [
          'level=warn',
          `ts=${Date.now()}`,
          ...(this.labels
            ? Object.entries(this.labels).map(([k, v]) => `${k}=${v}`)
            : []),
          ...Object.entries(payload.metadata).map(([k, v]) => `${k}=${v}`),
          ...Object.entries(payload.labels).map(([k, v]) => `${k}=${v}`),
          `msg=${msg}`,
        ].join(' '),
      );
  };

  public readonly error = (msg: string, payload: LogPayload) => {
    if (this.min <= LogLevel.ERROR)
      console.error(
        [
          'level=error',
          `ts=${Date.now()}`,
          ...(this.labels
            ? Object.entries(this.labels).map(([k, v]) => `${k}=${v}`)
            : []),
          ...Object.entries(payload.metadata).map(([k, v]) => `${k}=${v}`),
          ...Object.entries(payload.labels).map(([k, v]) => `${k}=${v}`),
          `msg=${msg}`,
        ].join(' '),
      );
  };
}
