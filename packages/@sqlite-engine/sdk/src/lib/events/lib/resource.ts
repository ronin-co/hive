import {
  BaseEvent,
  type BaseEventConfig,
  type SerializedBaseEvent,
} from '@/lib/events/lib/base';
import type { Query } from '@/lib/query';
import type { MetadataFor, Selector } from '@/lib/selector';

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
    resource: this.resource.key,
  });
}

export type SerializedResourceGetSizeEvent = SerializedBaseEvent & {
  type: typeof ResourceGetSizeEvent.type;
  resource: Selector['key'];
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
    resource: this.resource.key,
  });
}

export type SerializedResourceGetMetadataEvent = SerializedBaseEvent & {
  type: typeof ResourceGetMetadataEvent.type;
  resource: Selector['key'];
};

export class ResourceSetMetadataEvent extends BaseEvent {
  public static readonly type = 'resource:set-metadata' as const;
  public readonly type = ResourceSetMetadataEvent.type;

  public readonly resource: Selector;
  public readonly metadata: MetadataFor<Selector>;

  constructor(
    config: BaseEventConfig & {
      resource: Selector;
      metadata: MetadataFor<Selector>;
    },
  ) {
    super(config);

    this.resource = config.resource;
    this.metadata = config.metadata;
  }

  public readonly serialize = (): SerializedResourceSetMetadataEvent => ({
    id: this.id,
    type: this.type,
    trace: this.trace,
    resource: this.resource.key,
    metadata: this.metadata,
  });
}

export type SerializedResourceSetMetadataEvent = SerializedBaseEvent & {
  type: typeof ResourceSetMetadataEvent.type;
  resource: Selector['key'];
  metadata: MetadataFor<Selector>;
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
    resource: this.resource.key,
  });
}

export type SerializedResourceGetContentsEvent = SerializedBaseEvent & {
  type: typeof ResourceGetContentsEvent.type;
  resource: Selector['key'];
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
    resource: this.resource.key,
  });
}

export type SerializedResourceSetContentsEvent = SerializedBaseEvent & {
  type: typeof ResourceSetContentsEvent.type;
  resource: Selector['key'];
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
    resource: this.resource.key,
    query: this.query,
  });
}

export type SerializedResourceQueryEvent = SerializedBaseEvent & {
  type: typeof ResourceQueryEvent.type;
  resource: Selector['key'];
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
    resource: this.resource.key,
  });
}

export type SerializedResourceCloseEvent = SerializedBaseEvent & {
  type: typeof ResourceCloseEvent.type;
  resource: Selector['key'];
};

export type SerializedResourceEvent =
  | SerializedResourceGetSizeEvent
  | SerializedResourceGetMetadataEvent
  | SerializedResourceSetMetadataEvent
  | SerializedResourceGetContentsEvent
  | SerializedResourceSetContentsEvent
  | SerializedResourceQueryEvent
  | SerializedResourceCloseEvent;

export type ResourceEventType =
  | typeof ResourceGetSizeEvent.type
  | typeof ResourceGetMetadataEvent.type
  | typeof ResourceSetMetadataEvent.type
  | typeof ResourceGetContentsEvent.type
  | typeof ResourceSetContentsEvent.type
  | typeof ResourceQueryEvent.type
  | typeof ResourceCloseEvent.type;

export interface ResourceEventMap {
  [ResourceGetSizeEvent.type]: (event: ResourceGetSizeEvent) => void;
  [ResourceGetMetadataEvent.type]: (event: ResourceGetMetadataEvent) => void;
  [ResourceSetMetadataEvent.type]: (event: ResourceSetMetadataEvent) => void;
  [ResourceGetContentsEvent.type]: (event: ResourceGetContentsEvent) => void;
  [ResourceSetContentsEvent.type]: (event: ResourceSetContentsEvent) => void;
  [ResourceQueryEvent.type]: (event: ResourceQueryEvent) => void;
  [ResourceCloseEvent.type]: (event: ResourceCloseEvent) => void;
}
