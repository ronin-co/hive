import type { SerializedError } from '@/errors';
import { serializeError } from '@/errors';
import {
  BaseEvent,
  type BaseEventConfig,
  type SerializedBaseEvent,
} from '@/events/lib/base';

export class UnexpectedErrorEvent extends BaseEvent {
  public static readonly type = 'unexpected-error' as const;
  public readonly type = UnexpectedErrorEvent.type;

  /**
   * `Error` instance that was thrown and captured.
   */
  public readonly error: Error;

  constructor(config: BaseEventConfig & { error: Error }) {
    super(config);

    this.error = config.error;
  }

  public readonly serialize = (): SerializedUnexpectedErrorEvent => ({
    id: this.id,
    type: this.type,
    trace: this.trace,
    error: serializeError(this.error),
  });
}

export type SerializedUnexpectedErrorEvent = SerializedBaseEvent & {
  type: typeof UnexpectedErrorEvent.type;
  error: SerializedError;
};

export type UnexpectedErrorEventType = typeof UnexpectedErrorEvent.type;

export interface UnexpectedErrorEventMap {
  [UnexpectedErrorEvent.type]: (event: UnexpectedErrorEvent) => void;
}
