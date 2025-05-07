import { BaseEvent, type SerializedBaseEvent } from '@/lib/events/lib/base';

export class EngineStartEvent extends BaseEvent {
  public static readonly type = 'engine:start' as const;
  public readonly type = EngineStartEvent.type;

  public readonly serialize = (): SerializedEngineStartEvent => ({
    id: this.id,
    type: this.type,
    trace: this.trace,
  });
}

export type SerializedEngineStartEvent = SerializedBaseEvent & {
  type: typeof EngineStartEvent.type;
};

export class EngineStopEvent extends BaseEvent {
  public static readonly type = 'engine:stop' as const;
  public readonly type = EngineStopEvent.type;

  public readonly serialize = (): SerializedEngineStopEvent => ({
    id: this.id,
    type: this.type,
    trace: this.trace,
  });
}

export type SerializedEngineStopEvent = SerializedBaseEvent & {
  type: typeof EngineStopEvent.type;
};

export type SerializedEngineEvent =
  | SerializedEngineStartEvent
  | SerializedEngineStopEvent;

export type EngineEventType = typeof EngineStartEvent.type | typeof EngineStopEvent.type;

export interface EngineEventMap {
  [EngineStartEvent.type]: (event: EngineStartEvent) => void;
  [EngineStopEvent.type]: (event: EngineStopEvent) => void;
}
