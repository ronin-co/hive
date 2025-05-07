import type { SerializedError } from '@/lib/errors';
import { serializeError } from '@/lib/errors';
import {
  BaseEvent,
  type BaseEventConfig,
  type SerializedBaseEvent,
} from '@/lib/events/lib/base';

export class ErrorEvent extends BaseEvent {
  public static readonly type = 'err' as const;
  public readonly type = ErrorEvent.type;

  /**
   * `Error` instance that was thrown and captured.
   */
  public readonly error: Error;

  constructor(config: BaseEventConfig & { error: Error }) {
    super(config);

    this.error = config.error;
  }

  public readonly serialize = (): SerializedErrorEvent => ({
    id: this.id,
    type: this.type,
    trace: this.trace,
    error: serializeError(this.error),
  });
}

export type SerializedErrorEvent = SerializedBaseEvent & {
  type: typeof ErrorEvent.type;
  error: SerializedError;
};

export type ErrorEventType = typeof ErrorEvent.type;

export interface ErrorEventMap {
  [ErrorEvent.type]: (event: ErrorEvent) => void;
}
