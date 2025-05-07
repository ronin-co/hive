import {
  BaseEvent,
  type BaseEventConfig,
  type SerializedBaseEvent,
} from '@/lib/events/lib/base';

export class IndexStartEvent extends BaseEvent {
  public static readonly type = 'index:start' as const;
  public readonly type = IndexStartEvent.type;

  public readonly serialize = (): SerializedIndexStartEvent => ({
    id: this.id,
    type: this.type,
    trace: this.trace,
  });
}

export type SerializedIndexStartEvent = SerializedBaseEvent & {
  type: typeof IndexStartEvent.type;
};

export class IndexStopEvent extends BaseEvent {
  public static readonly type = 'index:stop' as const;
  public readonly type = IndexStopEvent.type;

  public readonly serialize = (): SerializedIndexStopEvent => ({
    id: this.id,
    type: this.type,
    trace: this.trace,
  });
}

export type SerializedIndexStopEvent = SerializedBaseEvent & {
  type: typeof IndexStopEvent.type;
};

export class IndexCompleteEvent extends BaseEvent {
  public static readonly type = 'index:complete' as const;
  public readonly type = IndexCompleteEvent.type;

  public readonly resources: number;

  constructor(config: BaseEventConfig & { resources: number }) {
    super(config);

    this.resources = config.resources;
  }

  public readonly serialize = (): SerializedIndexCompleteEvent => ({
    id: this.id,
    type: this.type,
    trace: this.trace,
    resources: this.resources,
  });
}

export type SerializedIndexCompleteEvent = SerializedBaseEvent & {
  type: typeof IndexCompleteEvent.type;
  resources: number;
};

export class IndexUpdateEvent extends BaseEvent {
  public static readonly type = 'index:update' as const;
  public readonly type = IndexUpdateEvent.type;

  public readonly resources: number;

  constructor(config: BaseEventConfig & { resources: number }) {
    super(config);

    this.resources = config.resources;
  }

  public readonly serialize = (): SerializedIndexUpdateEvent => ({
    id: this.id,
    type: this.type,
    trace: this.trace,
    resources: this.resources,
  });
}

export type SerializedIndexUpdateEvent = SerializedBaseEvent & {
  type: typeof IndexUpdateEvent.type;
  resources: number;
};

export type SerializedIndexEvent =
  | SerializedIndexStartEvent
  | SerializedIndexStopEvent
  | SerializedIndexCompleteEvent
  | SerializedIndexUpdateEvent;

export type IndexEventType =
  | typeof IndexStartEvent.type
  | typeof IndexStopEvent.type
  | typeof IndexCompleteEvent.type
  | typeof IndexUpdateEvent.type;

export interface IndexEventMap {
  [IndexStartEvent.type]: (event: IndexStartEvent) => void;
  [IndexStopEvent.type]: (event: IndexStopEvent) => void;
  [IndexCompleteEvent.type]: (event: IndexCompleteEvent) => void;
  [IndexUpdateEvent.type]: (event: IndexUpdateEvent) => void;
}
