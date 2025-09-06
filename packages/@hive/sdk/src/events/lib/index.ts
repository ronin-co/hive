import {
  BaseEvent,
  type BaseEventConfig,
  type SerializedBaseEvent,
} from '@/events/lib/base';
import type { Selector } from '@/selector';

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

export class IndexRefreshEvent extends BaseEvent {
  public static readonly type = 'index:refresh' as const;
  public readonly type = IndexRefreshEvent.type;

  public readonly parent: Selector<'namespace' | 'database'> | null | undefined;

  constructor(
    config: BaseEventConfig & {
      parent: Selector<'namespace' | 'database'> | null | undefined;
    },
  ) {
    super(config);

    this.parent = config.parent;
  }

  public readonly serialize = (): SerializedIndexRefreshEvent => ({
    id: this.id,
    type: this.type,
    trace: this.trace,
    parent: this.parent,
  });
}

export type SerializedIndexRefreshEvent = SerializedBaseEvent & {
  type: typeof IndexRefreshEvent.type;
  parent: Selector<'namespace' | 'database'> | null | undefined;
};

export type SerializedIndexEvent =
  | SerializedIndexStartEvent
  | SerializedIndexStopEvent
  | SerializedIndexRefreshEvent;

export type IndexEventType =
  | typeof IndexStartEvent.type
  | typeof IndexStopEvent.type
  | typeof IndexRefreshEvent.type;

export interface IndexEventMap {
  [IndexStartEvent.type]: IndexStartEvent;
  [IndexStopEvent.type]: IndexStopEvent;
  [IndexRefreshEvent.type]: IndexRefreshEvent;
}
