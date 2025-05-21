import {
  BaseEvent,
  type BaseEventConfig,
  type SerializedBaseEvent,
} from '@/lib/events/lib/base';
import type { Query } from '@/lib/query';
import type { Selector, SerializedSelector } from '@/lib/selector';

export class ResourceGetSizeEvent extends BaseEvent {
  public static readonly type = 'resource:get-size' as const;
  public readonly type = ResourceGetSizeEvent.type;

  public readonly resource: Selector;

  constructor(
    config: BaseEventConfig & {
      resource: Selector;
    },
  ) {
    super(config);

    this.resource = config.resource;
  }

  public readonly serialize = (): SerializedResourceGetSizeEvent => ({
    id: this.id,
    type: this.type,
    trace: this.trace,
    resource: this.resource.toJSON(),
  });
}

export type SerializedResourceGetSizeEvent = SerializedBaseEvent & {
  type: typeof ResourceGetSizeEvent.type;
  resource: SerializedSelector;
};

export class ResourceGetHashEvent extends BaseEvent {
  public static readonly type = 'resource:get-hash' as const;
  public readonly type = ResourceGetHashEvent.type;

  public readonly resource: Selector;

  constructor(config: BaseEventConfig & { resource: Selector }) {
    super(config);

    this.resource = config.resource;
  }

  public readonly serialize = (): SerializedResourceGetHashEvent => ({
    id: this.id,
    type: this.type,
    trace: this.trace,
    resource: this.resource.toJSON(),
  });
}

export type SerializedResourceGetHashEvent = SerializedBaseEvent & {
  type: typeof ResourceGetHashEvent.type;
  resource: SerializedSelector;
};

export class ResourceGetMetadataEvent extends BaseEvent {
  public static readonly type = 'resource:get-metadata' as const;
  public readonly type = ResourceGetMetadataEvent.type;

  public readonly resource: Selector;

  constructor(config: BaseEventConfig & { resource: Selector }) {
    super(config);

    this.resource = config.resource;
  }

  public readonly serialize = (): SerializedResourceGetMetadataEvent => ({
    id: this.id,
    type: this.type,
    trace: this.trace,
    resource: this.resource.toJSON(),
  });
}

export type SerializedResourceGetMetadataEvent = SerializedBaseEvent & {
  type: typeof ResourceGetMetadataEvent.type;
  resource: SerializedSelector;
};

export class ResourceSetMetadataEvent extends BaseEvent {
  public static readonly type = 'resource:set-metadata' as const;
  public readonly type = ResourceSetMetadataEvent.type;

  public readonly resource: Selector;

  constructor(config: BaseEventConfig & { resource: Selector }) {
    super(config);

    this.resource = config.resource;
  }

  public readonly serialize = (): SerializedResourceSetMetadataEvent => ({
    id: this.id,
    type: this.type,
    trace: this.trace,
    resource: this.resource.toJSON(),
  });
}

export type SerializedResourceSetMetadataEvent = SerializedBaseEvent & {
  type: typeof ResourceSetMetadataEvent.type;
  resource: SerializedSelector;
};

export class ResourceGetContentsEvent extends BaseEvent {
  public static readonly type = 'resource:get-contents' as const;
  public readonly type = ResourceGetContentsEvent.type;

  public readonly resource: Selector;

  constructor(config: BaseEventConfig & { resource: Selector }) {
    super(config);

    this.resource = config.resource;
  }

  public readonly serialize = (): SerializedResourceGetContentsEvent => ({
    id: this.id,
    type: this.type,
    trace: this.trace,
    resource: this.resource.toJSON(),
  });
}

export type SerializedResourceGetContentsEvent = SerializedBaseEvent & {
  type: typeof ResourceGetContentsEvent.type;
  resource: SerializedSelector;
};

export class ResourceSetContentsEvent extends BaseEvent {
  public static readonly type = 'resource:set-contents' as const;
  public readonly type = ResourceSetContentsEvent.type;

  public readonly resource: Selector;

  constructor(config: BaseEventConfig & { resource: Selector }) {
    super(config);

    this.resource = config.resource;
  }

  public readonly serialize = (): SerializedResourceSetContentsEvent => ({
    id: this.id,
    type: this.type,
    trace: this.trace,
    resource: this.resource.toJSON(),
  });
}

export type SerializedResourceSetContentsEvent = SerializedBaseEvent & {
  type: typeof ResourceSetContentsEvent.type;
  resource: SerializedSelector;
};

export class ResourceQueryEvent extends BaseEvent {
  public static readonly type = 'resource:query' as const;
  public readonly type = ResourceQueryEvent.type;

  public readonly resource: Selector;
  public readonly query: Query;

  constructor(config: BaseEventConfig & { resource: Selector; query: Query }) {
    super(config);

    this.resource = config.resource;
    this.query = config.query;
  }

  public readonly serialize = (): SerializedResourceQueryEvent => ({
    id: this.id,
    type: this.type,
    trace: this.trace,
    resource: this.resource.toJSON(),
    query: this.query,
  });
}

export type SerializedResourceQueryEvent = SerializedBaseEvent & {
  type: typeof ResourceQueryEvent.type;
  resource: SerializedSelector;
  query: Query;
};

export class ResourceCloseEvent extends BaseEvent {
  public static readonly type = 'resource:close' as const;
  public readonly type = ResourceCloseEvent.type;

  public readonly resource: Selector;

  constructor(config: BaseEventConfig & { resource: Selector }) {
    super(config);

    this.resource = config.resource;
  }

  public readonly serialize = (): SerializedResourceCloseEvent => ({
    id: this.id,
    type: this.type,
    trace: this.trace,
    resource: this.resource.toJSON(),
  });
}

export type SerializedResourceCloseEvent = SerializedBaseEvent & {
  type: typeof ResourceCloseEvent.type;
  resource: SerializedSelector;
};

export type SerializedResourceEvent =
  | SerializedResourceGetSizeEvent
  | SerializedResourceGetHashEvent
  | SerializedResourceGetMetadataEvent
  | SerializedResourceSetMetadataEvent
  | SerializedResourceGetContentsEvent
  | SerializedResourceSetContentsEvent
  | SerializedResourceQueryEvent
  | SerializedResourceCloseEvent;

export type ResourceEventType =
  | typeof ResourceGetSizeEvent.type
  | typeof ResourceGetHashEvent.type
  | typeof ResourceGetMetadataEvent.type
  | typeof ResourceSetMetadataEvent.type
  | typeof ResourceGetContentsEvent.type
  | typeof ResourceSetContentsEvent.type
  | typeof ResourceQueryEvent.type
  | typeof ResourceCloseEvent.type;

export interface ResourceEventMap {
  [ResourceGetSizeEvent.type]: (event: ResourceGetSizeEvent) => void;
  [ResourceGetHashEvent.type]: (event: ResourceGetHashEvent) => void;
  [ResourceGetMetadataEvent.type]: (event: ResourceGetMetadataEvent) => void;
  [ResourceSetMetadataEvent.type]: (event: ResourceSetMetadataEvent) => void;
  [ResourceGetContentsEvent.type]: (event: ResourceGetContentsEvent) => void;
  [ResourceSetContentsEvent.type]: (event: ResourceSetContentsEvent) => void;
  [ResourceQueryEvent.type]: (event: ResourceQueryEvent) => void;
  [ResourceCloseEvent.type]: (event: ResourceCloseEvent) => void;
}
