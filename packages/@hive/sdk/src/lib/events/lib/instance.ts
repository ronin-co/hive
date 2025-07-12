import { BaseEvent, type SerializedBaseEvent } from '@/lib/events/lib/base';

export class InstanceStartEvent extends BaseEvent {
  public static readonly type = 'instance:start' as const;
  public readonly type = InstanceStartEvent.type;

  public readonly serialize = (): SerializedInstanceStartEvent => ({
    id: this.id,
    type: this.type,
    trace: this.trace,
  });
}

export type SerializedInstanceStartEvent = SerializedBaseEvent & {
  type: typeof InstanceStartEvent.type;
};

export class InstanceStopEvent extends BaseEvent {
  public static readonly type = 'instance:stop' as const;
  public readonly type = InstanceStopEvent.type;

  public readonly serialize = (): SerializedInstanceStopEvent => ({
    id: this.id,
    type: this.type,
    trace: this.trace,
  });
}

export type SerializedInstanceStopEvent = SerializedBaseEvent & {
  type: typeof InstanceStopEvent.type;
};

export type SerializedHiveEvent =
  | SerializedInstanceStartEvent
  | SerializedInstanceStopEvent;

export type HiveEventType =
  | typeof InstanceStartEvent.type
  | typeof InstanceStopEvent.type;

export interface HiveEventMap {
  [InstanceStartEvent.type]: (event: InstanceStartEvent) => void;
  [InstanceStopEvent.type]: (event: InstanceStopEvent) => void;
}
