import { type LogPayload, Logger, type Trace } from '@sqlite-engine/sdk';

export class SplitLogger extends Logger {
  private readonly loggers: Array<Logger>;

  constructor(loggers: Array<Logger>) {
    super();

    this.loggers = loggers;
  }

  public readonly start = (opts?: {
    trace?: Trace | null | undefined;
  }): Promise<SplitLogger> =>
    Promise.all(this.loggers.map((logger) => logger.start(opts))).then(() => this);

  public readonly stop = (opts?: {
    trace?: Trace | null | undefined;
  }): Promise<SplitLogger> =>
    Promise.all(this.loggers.map((logger) => logger.stop(opts))).then(() => this);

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
