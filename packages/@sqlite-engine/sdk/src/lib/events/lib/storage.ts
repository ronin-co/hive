import type { ResourceDescriptor, SerializedResourceDescriptor } from '@/lib/descriptor';
import {
  BaseEvent,
  type BaseEventConfig,
  type SerializedBaseEvent,
} from '@/lib/events/lib/base';
import type { ResourceFilter } from '@/lib/storage';

export class StorageStartEvent extends BaseEvent {
  public static readonly type = 'storage:start' as const;
  public readonly type = StorageStartEvent.type;

  public readonly serialize = (): SerializedStorageStartEvent => ({
    id: this.id,
    type: this.type,
    trace: this.trace,
  });
}

export type SerializedStorageStartEvent = SerializedBaseEvent & {
  type: typeof StorageStartEvent.type;
};

export class StorageStopEvent extends BaseEvent {
  public static readonly type = 'storage:stop' as const;
  public readonly type = StorageStopEvent.type;

  public readonly serialize = (): SerializedStorageStopEvent => ({
    id: this.id,
    type: this.type,
    trace: this.trace,
  });
}

export type SerializedStorageStopEvent = SerializedBaseEvent & {
  type: typeof StorageStopEvent.type;
};

export class StorageCreateEvent extends BaseEvent {
  public static readonly type = 'storage:create' as const;
  public readonly type = StorageCreateEvent.type;

  public readonly resource: ResourceDescriptor;

  constructor(config: BaseEventConfig & { resource: ResourceDescriptor }) {
    super(config);

    this.resource = config.resource;
  }

  public readonly serialize = (): SerializedStorageCreateEvent => ({
    id: this.id,
    type: this.type,
    trace: this.trace,
    resource: this.resource.toJSON(),
  });
}

export type SerializedStorageCreateEvent = SerializedBaseEvent & {
  type: typeof StorageCreateEvent.type;
  resource: SerializedResourceDescriptor;
};

export class StorageListEvent extends BaseEvent {
  public static readonly type = 'storage:list' as const;
  public readonly type = StorageListEvent.type;

  public readonly filter: ResourceFilter | null;
  public readonly results: number;

  constructor(
    config: BaseEventConfig & { filter: ResourceFilter | null; results: number },
  ) {
    super(config);

    this.filter = config.filter;
    this.results = config.results;
  }

  public readonly serialize = (): SerializedStorageListEvent => ({
    id: this.id,
    type: this.type,
    trace: this.trace,
    filter: this.filter,
    results: this.results,
  });
}

export type SerializedStorageListEvent = SerializedBaseEvent & {
  type: typeof StorageListEvent.type;
  filter: ResourceFilter | null;
  results: number;
};

export class StorageHasEvent extends BaseEvent {
  public static readonly type = 'storage:has' as const;
  public readonly type = StorageHasEvent.type;

  public readonly resource: ResourceDescriptor;

  constructor(config: BaseEventConfig & { resource: ResourceDescriptor }) {
    super(config);

    this.resource = config.resource;
  }

  public readonly serialize = (): SerializedStorageHasEvent => ({
    id: this.id,
    type: this.type,
    trace: this.trace,
    resource: this.resource.toJSON(),
  });
}

export type SerializedStorageHasEvent = SerializedBaseEvent & {
  type: typeof StorageHasEvent.type;
  resource: SerializedResourceDescriptor;
};

export class StorageGetEvent extends BaseEvent {
  public static readonly type = 'storage:get' as const;
  public readonly type = StorageGetEvent.type;

  public readonly resource: ResourceDescriptor;

  constructor(config: BaseEventConfig & { resource: ResourceDescriptor }) {
    super(config);

    this.resource = config.resource;
  }

  public readonly serialize = (): SerializedStorageGetEvent => ({
    id: this.id,
    type: this.type,
    trace: this.trace,
    resource: this.resource.toJSON(),
  });
}

export type SerializedStorageGetEvent = SerializedBaseEvent & {
  type: typeof StorageGetEvent.type;
  resource: SerializedResourceDescriptor;
};

export class StorageFreeEvent extends BaseEvent {
  public static readonly type = 'storage:free' as const;
  public readonly type = StorageFreeEvent.type;

  public readonly resource: ResourceDescriptor;

  constructor(config: BaseEventConfig & { resource: ResourceDescriptor }) {
    super(config);

    this.resource = config.resource;
  }

  public readonly serialize = (): SerializedStorageFreeEvent => ({
    id: this.id,
    type: this.type,
    trace: this.trace,
    resource: this.resource.toJSON(),
  });
}

export type SerializedStorageFreeEvent = SerializedBaseEvent & {
  type: typeof StorageFreeEvent.type;
  resource: SerializedResourceDescriptor;
};

export class StorageDeleteEvent extends BaseEvent {
  public static readonly type = 'storage:delete' as const;
  public readonly type = StorageDeleteEvent.type;

  public readonly resource: ResourceDescriptor;

  constructor(config: BaseEventConfig & { resource: ResourceDescriptor }) {
    super(config);

    this.resource = config.resource;
  }

  public readonly serialize = (): SerializedStorageDeleteEvent => ({
    id: this.id,
    type: this.type,
    trace: this.trace,
    resource: this.resource.toJSON(),
  });
}

export type SerializedStorageDeleteEvent = SerializedBaseEvent & {
  type: typeof StorageDeleteEvent.type;
  resource: SerializedResourceDescriptor;
};

export type StorageEvent =
  | StorageStartEvent
  | StorageStopEvent
  | StorageCreateEvent
  | StorageListEvent
  | StorageHasEvent
  | StorageGetEvent
  | StorageFreeEvent
  | StorageDeleteEvent;

export type StorageEventType =
  | typeof StorageStartEvent.type
  | typeof StorageStopEvent.type
  | typeof StorageCreateEvent.type
  | typeof StorageListEvent.type
  | typeof StorageHasEvent.type
  | typeof StorageGetEvent.type
  | typeof StorageFreeEvent.type
  | typeof StorageDeleteEvent.type;

export interface StorageEventMap {
  [StorageStartEvent.type]: (event: StorageStartEvent) => void;
  [StorageStopEvent.type]: (event: StorageStopEvent) => void;
  [StorageCreateEvent.type]: (event: StorageCreateEvent) => void;
  [StorageListEvent.type]: (event: StorageListEvent) => void;
  [StorageHasEvent.type]: (event: StorageHasEvent) => void;
  [StorageGetEvent.type]: (event: StorageGetEvent) => void;
  [StorageFreeEvent.type]: (event: StorageFreeEvent) => void;
  [StorageDeleteEvent.type]: (event: StorageDeleteEvent) => void;
}
