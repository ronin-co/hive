import type { Trace } from '@/operation';

export type BaseEventConfig = {
  id?: string | null | undefined;
  trace?: Trace | null | undefined;
};

export abstract class BaseEvent {
  /**
   * Unique event identifier.
   */
  public readonly id: string;

  /**
   * Trace identifier.
   */
  public readonly trace: Trace;

  constructor(config?: BaseEventConfig) {
    this.id = config?.id ?? crypto.randomUUID();
    this.trace = config?.trace ?? crypto.randomUUID();
  }
}

export type SerializedBaseEvent = {
  id: string;
  trace: Trace;
};
