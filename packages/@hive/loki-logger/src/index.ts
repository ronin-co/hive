import { Logger, LogLevel, type LogPayload } from '@hive/sdk/logger';

type LokiLoggerConfig = {
  /**
   * Host of the Loki instance to push logs to.
   */
  host: string;

  /**
   * Headers to send with each request to the Loki instance.
   */
  headers?: Record<string, string> | null | undefined;

  /**
   * Set of indexed labels to be added to all log messages.
   */
  labels?: Record<string, string | null> | null | undefined;

  /**
   * Prefix to prepend to all log messages.
   *
   * @default null
   */
  prefix?: string | null | undefined;

  /**
   * Minimum log level to push to Loki.
   *
   * @default LogLevel.INFO
   */
  min?: LogLevel | null | undefined;
};

export class LokiLogger extends Logger {
  /**
   * Minimum log level to push to Loki.
   */
  private readonly min: LogLevel;

  /**
   * Host of the Loki instance to push logs to.
   */
  private readonly host: string;

  /**
   * Headers to send with each request to the Loki instance.
   */
  private readonly headers: Record<string, string>;

  /**
   * Prefix to prepend to all log messages.
   */
  private readonly prefix: string | null;

  /**
   * Set of indexed labels to be added to all log messages.
   */
  private readonly labels: Record<string, string | null>;

  /**
   * Buffer for storing log messages before they are flushed to the
   * Loki instance.
   *
   * @key Serialized combination of labels.
   * @value Array of tuples containing the timestamp, the serialized contents of
   * the log message and the metadata.
   */
  private buffer: Map<string, Array<[number, string, Record<string, string>]>>;

  /**
   * Interval for flushing logs to the Loki instance.
   */
  private flushInterval: ReturnType<typeof setInterval> | null;

  constructor(config: LokiLoggerConfig) {
    super();

    this.host = config.host;
    this.headers = config.headers ?? {};
    this.labels = config.labels ?? {};
    this.prefix = config.prefix ?? null;
    this.min = config.min ?? LogLevel.INFO;

    this.flushInterval = null;
    this.buffer = new Map<string, Array<[number, string, Record<string, string>]>>();
  }

  /**
   * Internal method for flushing the current log buffer to the Loki instance.
   *
   * @returns Promise resolving when the buffer has been flushed.
   */
  private readonly flush = async (): Promise<void> => {
    // Return early if the buffer is empty.
    if (this.buffer.size === 0) return;

    // Push the buffer to the Loki instance.
    await fetch(`${this.host}/loki/api/v1/push`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...this.headers,
      },
      body: JSON.stringify({
        streams: Array.from(this.buffer.entries()).map(([key, value]) => ({
          stream: { ...this.labels, ...JSON.parse(key) },
          values: value.map(([timestamp, content, metadata]) => [
            timestamp.toString(),
            content,
            metadata,
          ]),
        })),
      }),
    }).then(async (res) => {
      if (res.status !== 204) {
        console.error(await res.text());

        throw new Error(`Error flushing logs to Loki (${res.status} ${res.statusText})`);
      }

      return res;
    });

    this.buffer.clear();
  };

  /**
   * Internal method for logging a message to the Loki instance.
   *
   * @param level Log level.
   * @param msg Message to log.
   * @param payload Payload containing log message labels and metadata.
   */
  private readonly log = (
    level: 'debug' | 'info' | 'warn' | 'error',
    msg: string,
    payload: LogPayload,
  ) => {
    const filteredLabels: Record<string, string> = {};
    for (const [key, value] of [
      ...Object.entries(this.labels),
      ...Object.entries(payload.labels),
    ]) {
      if (value !== null) filteredLabels[key] = value as string;
    }

    const filteredMetadata: Record<string, string> = {};
    for (const [key, value] of Object.entries(payload.metadata)) {
      if (value !== null) filteredMetadata[key] = value as string;
    }

    // Append the log level to the metadata.
    filteredMetadata.level = level;

    const key = JSON.stringify(filteredLabels);
    const buffer = this.buffer.get(key);

    if (buffer) {
      buffer.push([Date.now() * 1_000_000, msg, filteredMetadata]);
    } else {
      this.buffer.set(key, [[Date.now() * 1_000_000, msg, filteredMetadata]]);
    }
  };

  public readonly start = async (): Promise<LokiLogger> => {
    // Validate the connection to the Loki instance.
    await fetch(`${this.host}/ready`, {
      method: 'GET',
      headers: this.headers,
    }).then((res) => {
      if (res.status !== 200)
        throw new Error(
          `Unable to reach Loki instance (${res.status} ${res.statusText})`,
        );
    });

    // Initialize the flush interval.
    this.flushInterval = setInterval(() => this.flush().catch(console.error), 5_000);

    return this;
  };

  public readonly stop = async (): Promise<LokiLogger> => {
    // Clear the flush interval.
    if (this.flushInterval) clearInterval(this.flushInterval);
    this.flushInterval = null;

    // Flush the buffer to the Loki instance.
    await this.flush();

    return this;
  };

  public readonly debug = (msg: string, payload: LogPayload) => {
    if (this.min <= LogLevel.DEBUG)
      this.log('debug', `${this.prefix ? `[${this.prefix}] ` : ''}${msg}`, payload);
  };

  public readonly info = (msg: string, payload: LogPayload) => {
    if (this.min <= LogLevel.INFO)
      this.log('info', `${this.prefix ? `[${this.prefix}] ` : ''}${msg}`, payload);
  };

  public readonly warn = (msg: string, payload: LogPayload) => {
    if (this.min <= LogLevel.WARN)
      this.log('warn', `${this.prefix ? `[${this.prefix}] ` : ''}${msg}`, payload);
  };

  public readonly error = (msg: string, payload: LogPayload) => {
    if (this.min <= LogLevel.ERROR)
      this.log('error', `${this.prefix ? `[${this.prefix}] ` : ''}${msg}`, payload);
  };
}
