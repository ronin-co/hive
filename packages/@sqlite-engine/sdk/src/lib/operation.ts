import type { EventType } from '@/lib/events';

export type Trace = string;

export type OperationConfig = {
  id?: string | null | undefined;
  type?: EventType | null | undefined;
  trace?: Trace | null | undefined;
  start?: number | null | undefined;
  end?: number | null | undefined;
};

export type SerializedOperation = {
  id: string;
  type: EventType | null;
  trace: Trace | null;
  start: number;
  end: number | null;
};

export class Operation {
  /**
   * Unique identifier of the `Operation`.
   */
  public readonly id: string;

  /**
   * Optionally, a predefined type of the `Operation` as used internally
   * by the `Engine` instance and its core components.
   *
   * Allows for grouping related events and filtering them.
   */
  public readonly type: EventType | null;

  /**
   * Optionally, a trace identifier for the `Operation`.
   *
   * Primarily used for tracing and filtering.
   */
  public readonly trace: Trace | null;

  /**
   * Timestamp of when the `Operation` started.
   */
  public readonly start: number;

  /**
   * Timestamp of when the `Operation` ended.
   */
  public end: number | null;

  constructor(config?: OperationConfig) {
    this.id = config?.id ?? crypto.randomUUID();
    this.type = config?.type ?? null;
    this.trace = config?.trace ?? null;
    this.start = config?.start ?? performance.now();
    this.end = config?.end ?? null;
  }

  /**
   * Duration of how long the `Operation` took to complete.
   */
  public get duration(): number {
    if (!this.end) this.end = performance.now();
    return this.end - this.start;
  }

  /**
   * Set of labels to use for tracing, logging, and filtering.
   */
  public get labels(): Record<string, string | null> {
    return {
      trace_id: this.trace,
      operation_id: this.id,
      operation_type: this.type,
      operation_duration: this.duration?.toFixed(2) ?? null,
    };
  }

  /**
   * Serializes the `Operation` into a plain JSON-like object.
   *
   * @returns Object matching the `SerializedOperation` type.
   */
  public readonly serialize = (): SerializedOperation => ({
    id: this.id,
    type: this.type,
    trace: this.trace,
    start: this.start,
    end: this.end,
  });
}
