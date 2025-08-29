import {
  BaseEvent,
  type BaseEventConfig,
  type SerializedBaseEvent,
} from '@/events/lib/base';
import type { MetadataFor, Selector } from '@/selector';
import type { Transaction } from '@/transaction';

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

export class ResourceTransactionEvent extends BaseEvent {
  public static readonly type = 'resource:transaction' as const;
  public readonly type = ResourceTransactionEvent.type;

  public readonly resource: Selector;
  public readonly transaction: Transaction;

  constructor(
    config: BaseEventConfig & { resource: Selector; transaction: Transaction },
  ) {
    super(config);

    this.resource = config.resource;
    this.transaction = config.transaction;
  }

  public readonly serialize = (): SerializedResourceTransactionEvent => ({
    id: this.id,
    type: this.type,
    trace: this.trace,
    resource: this.resource.key,
    transaction: this.transaction,
  });
}

export type SerializedResourceTransactionEvent = SerializedBaseEvent & {
  type: typeof ResourceTransactionEvent.type;
  resource: Selector['key'];
  transaction: Transaction;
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
  | SerializedResourceTransactionEvent
  | SerializedResourceCloseEvent;

export type ResourceEventType =
  | typeof ResourceGetSizeEvent.type
  | typeof ResourceGetMetadataEvent.type
  | typeof ResourceSetMetadataEvent.type
  | typeof ResourceGetContentsEvent.type
  | typeof ResourceSetContentsEvent.type
  | typeof ResourceTransactionEvent.type
  | typeof ResourceCloseEvent.type;

export interface ResourceEventMap {
  [ResourceGetSizeEvent.type]: ResourceGetSizeEvent;
  [ResourceGetMetadataEvent.type]: ResourceGetMetadataEvent;
  [ResourceSetMetadataEvent.type]: ResourceSetMetadataEvent;
  [ResourceGetContentsEvent.type]: ResourceGetContentsEvent;
  [ResourceSetContentsEvent.type]: ResourceSetContentsEvent;
  [ResourceTransactionEvent.type]: ResourceTransactionEvent;
  [ResourceCloseEvent.type]: ResourceCloseEvent;
}
