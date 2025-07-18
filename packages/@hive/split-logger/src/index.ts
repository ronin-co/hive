import { Logger, type LogPayload } from '@hive/sdk/logger';

export class SplitLogger extends Logger {
  /**
   * Array containing all configured `Logger` instances.
   */
  public readonly loggers: Array<Logger>;

  constructor(loggers: Array<Logger>) {
    super();

    this.loggers = loggers;
  }

  public readonly debug = (msg: string, payload: LogPayload) => {
    for (const logger of this.loggers) logger.debug(msg, payload);
  };

  public readonly info = (msg: string, payload: LogPayload) => {
    for (const logger of this.loggers) logger.info(msg, payload);
  };

  public readonly warn = (msg: string, payload: LogPayload) => {
    for (const logger of this.loggers) logger.warn(msg, payload);
  };

  public readonly error = (msg: string, payload: LogPayload) => {
    for (const logger of this.loggers) logger.error(msg, payload);
  };
}
