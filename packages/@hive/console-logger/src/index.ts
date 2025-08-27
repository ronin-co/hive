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

  /**
   * Whether to pretty-print log messages.
   *
   * @default false
   */
  pretty?: boolean | null | undefined;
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

  /**
   * Whether to pretty-print log messages.
   */
  private readonly pretty: boolean;

  constructor(config?: ConsoleLoggerConfig) {
    super();

    this.labels = config?.labels ?? null;
    this.min = config?.min ?? LogLevel.INFO;
    this.pretty = config?.pretty ?? false;
  }

  public readonly debug = (msg: string, payload: LogPayload) => {
    if (this.min <= LogLevel.DEBUG)
      this.pretty
        ? console.debug(['[DEBUG]', `[${new Date().toISOString()}]`, msg].join(' '), {
            ...this.labels,
            ...payload.metadata,
            ...payload.labels,
          })
        : console.debug(
            [
              'level=debug',
              `ts=${new Date().toISOString()}`,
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
      this.pretty
        ? console.info(['[INFO]', `[${new Date().toISOString()}]`, msg].join(' '), {
            ...this.labels,
            ...payload.metadata,
            ...payload.labels,
          })
        : console.info(
            [
              'level=info',
              `ts=${new Date().toISOString()}`,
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
      this.pretty
        ? console.warn(['[WARN]', `[${new Date().toISOString()}]`, msg].join(' '), {
            ...this.labels,
            ...payload.metadata,
            ...payload.labels,
          })
        : console.warn(
            [
              'level=warn',
              `ts=${new Date().toISOString()}`,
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
      this.pretty
        ? console.error(['[ERROR]', `[${new Date().toISOString()}]`, msg].join(' '), {
            ...this.labels,
            ...payload.metadata,
            ...payload.labels,
          })
        : console.error(
            [
              'level=error',
              `ts=${new Date().toISOString()}`,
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
