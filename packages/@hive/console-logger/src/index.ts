import { Logger, LogLevel, type LogPayload } from '@hive/sdk';

export type ConsoleLoggerConfig = {
  /**
   * Optional prefix to prepend to all log messages.
   *
   * @default null
   */
  prefix?: string | null | undefined;

  /**
   * Optional minimum log level to display.
   *
   * @default LogLevel.INFO
   */
  min?: LogLevel;
};

export class ConsoleLogger extends Logger {
  /**
   * Optional prefix to prepend to all log messages.
   */
  private readonly prefix: string | null;

  /**
   * Minimum log level to display.
   */
  private readonly min: LogLevel;

  constructor(config?: ConsoleLoggerConfig) {
    super();

    this.prefix = config?.prefix ?? null;
    this.min = config?.min ?? LogLevel.INFO;
  }

  /**
   * Label to prepend to all log messages.
   */
  private get label(): string {
    return [new Date().toISOString(), this.prefix]
      .filter(Boolean)
      .map((v) => `[${v}]`)
      .join(' ');
  }

  public readonly start = (): Promise<ConsoleLogger> => Promise.resolve(this);

  public readonly stop = (): Promise<ConsoleLogger> => Promise.resolve(this);

  public readonly debug = (msg: string, payload: LogPayload) => {
    if (this.min <= LogLevel.DEBUG)
      console.debug(`${this.label} ${msg}`, payload.metadata);
  };

  public readonly info = (msg: string, payload: LogPayload) => {
    if (this.min <= LogLevel.INFO) console.info(`${this.label} ${msg}`, payload.metadata);
  };

  public readonly warn = (msg: string, payload: LogPayload) => {
    if (this.min <= LogLevel.WARN) console.warn(`${this.label} ${msg}`, payload.metadata);
  };

  public readonly error = (msg: string, payload: LogPayload) => {
    if (this.min <= LogLevel.ERROR)
      console.error(`${this.label} ${msg}`, payload.metadata);
  };
}
