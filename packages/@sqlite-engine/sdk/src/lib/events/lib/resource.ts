import type {
  BranchDescriptor,
  DatabaseDescriptor,
  ResourceDescriptor,
  SerializedBranchDescriptor,
  SerializedDatabaseDescriptor,
  SerializedResourceDescriptor,
  SerializedSnapshotDescriptor,
  SnapshotDescriptor,
} from '@/lib/descriptor';
import {
  BaseEvent,
  type BaseEventConfig,
  type SerializedBaseEvent,
} from '@/lib/events/lib/base';
import type { Query } from '@/lib/query';

export class ResourceGetSizeEvent extends BaseEvent {
  public static readonly type = 'resource:get-size' as const;
  public readonly type = ResourceGetSizeEvent.type;

  public readonly resource: ResourceDescriptor;

  constructor(
    config: BaseEventConfig & {
      resource: DatabaseDescriptor | SnapshotDescriptor | BranchDescriptor;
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
  resource: SerializedResourceDescriptor;
};

export class ResourceGetHashEvent extends BaseEvent {
  public static readonly type = 'resource:get-hash' as const;
  public readonly type = ResourceGetHashEvent.type;

  public readonly resource: ResourceDescriptor;

  constructor(config: BaseEventConfig & { resource: ResourceDescriptor }) {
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
  resource: SerializedResourceDescriptor;
};

export class ResourceGetMetadataEvent extends BaseEvent {
  public static readonly type = 'resource:get-metadata' as const;
  public readonly type = ResourceGetMetadataEvent.type;

  public readonly resource: ResourceDescriptor;

  constructor(config: BaseEventConfig & { resource: ResourceDescriptor }) {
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
  resource: SerializedResourceDescriptor;
};

export class ResourceSetMetadataEvent extends BaseEvent {
  public static readonly type = 'resource:set-metadata' as const;
  public readonly type = ResourceSetMetadataEvent.type;

  public readonly resource: ResourceDescriptor;

  constructor(config: BaseEventConfig & { resource: ResourceDescriptor }) {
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
  resource: SerializedResourceDescriptor;
};

export class ResourceGetContentsEvent extends BaseEvent {
  public static readonly type = 'resource:get-contents' as const;
  public readonly type = ResourceGetContentsEvent.type;

  public readonly resource: ResourceDescriptor;

  constructor(config: BaseEventConfig & { resource: ResourceDescriptor }) {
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
  resource: SerializedResourceDescriptor;
};

export class ResourceSetContentsEvent extends BaseEvent {
  public static readonly type = 'resource:set-contents' as const;
  public readonly type = ResourceSetContentsEvent.type;

  public readonly resource: ResourceDescriptor;

  constructor(config: BaseEventConfig & { resource: ResourceDescriptor }) {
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
  resource: SerializedResourceDescriptor;
};

export class ResourceQueryEvent extends BaseEvent {
  public static readonly type = 'resource:query' as const;
  public readonly type = ResourceQueryEvent.type;

  public readonly resource: ResourceDescriptor;
  public readonly query: Query;

  constructor(config: BaseEventConfig & { resource: ResourceDescriptor; query: Query }) {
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
  resource: SerializedResourceDescriptor;
  query: Query;
};

export class ResourceCloseEvent extends BaseEvent {
  public static readonly type = 'resource:close' as const;
  public readonly type = ResourceCloseEvent.type;

  public readonly resource: ResourceDescriptor;

  constructor(config: BaseEventConfig & { resource: ResourceDescriptor }) {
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
  resource: SerializedResourceDescriptor;
};

export class ResourceSnapshotEvent extends BaseEvent {
  public static readonly type = 'resource:snapshot' as const;
  public readonly type = ResourceSnapshotEvent.type;

  public readonly database: DatabaseDescriptor;
  public readonly snapshot: SnapshotDescriptor;

  constructor(
    config: BaseEventConfig & {
      database: DatabaseDescriptor;
      snapshot: SnapshotDescriptor;
    },
  ) {
    super(config);

    this.database = config.database;
    this.snapshot = config.snapshot;
  }

  public readonly serialize = (): SerializedResourceSnapshotEvent => ({
    id: this.id,
    type: this.type,
    trace: this.trace,
    database: this.database.toJSON(),
    snapshot: this.snapshot.toJSON(),
  });
}

export type SerializedResourceSnapshotEvent = SerializedBaseEvent & {
  type: typeof ResourceSnapshotEvent.type;
  database: SerializedDatabaseDescriptor;
  snapshot: SerializedSnapshotDescriptor;
};

export class ResourceRestoreEvent extends BaseEvent {
  public static readonly type = 'resource:restore' as const;
  public readonly type = ResourceRestoreEvent.type;

  public readonly database: DatabaseDescriptor;
  public readonly snapshot: SnapshotDescriptor;

  constructor(
    config: BaseEventConfig & {
      database: DatabaseDescriptor;
      snapshot: SnapshotDescriptor;
    },
  ) {
    super(config);

    this.database = config.database;
    this.snapshot = config.snapshot;
  }

  public readonly serialize = (): SerializedResourceRestoreEvent => ({
    id: this.id,
    type: this.type,
    trace: this.trace,
    database: this.database.toJSON(),
    snapshot: this.snapshot.toJSON(),
  });
}

export type SerializedResourceRestoreEvent = SerializedBaseEvent & {
  type: typeof ResourceRestoreEvent.type;
  database: SerializedDatabaseDescriptor;
  snapshot: SerializedSnapshotDescriptor;
};

export class ResourceBranchEvent extends BaseEvent {
  public static readonly type = 'resource:branch' as const;
  public readonly type = ResourceBranchEvent.type;

  public readonly database: DatabaseDescriptor;
  public readonly branch: BranchDescriptor;

  constructor(
    config: BaseEventConfig & {
      database: DatabaseDescriptor;
      branch: BranchDescriptor;
    },
  ) {
    super(config);

    this.database = config.database;
    this.branch = config.branch;
  }

  public readonly serialize = (): SerializedResourceBranchEvent => ({
    id: this.id,
    type: this.type,
    trace: this.trace,
    database: this.database.toJSON(),
    branch: this.branch.toJSON(),
  });
}

export type SerializedResourceBranchEvent = SerializedBaseEvent & {
  type: typeof ResourceBranchEvent.type;
  database: SerializedDatabaseDescriptor;
  branch: SerializedBranchDescriptor;
};

export class ResourceMergeEvent extends BaseEvent {
  public static readonly type = 'resource:merge' as const;
  public readonly type = ResourceMergeEvent.type;

  public readonly database: DatabaseDescriptor;
  public readonly branch: BranchDescriptor;

  constructor(
    config: BaseEventConfig & {
      database: DatabaseDescriptor;
      branch: BranchDescriptor;
    },
  ) {
    super(config);

    this.database = config.database;
    this.branch = config.branch;
  }

  public readonly serialize = (): SerializedResourceMergeEvent => ({
    id: this.id,
    type: this.type,
    trace: this.trace,
    database: this.database.toJSON(),
    branch: this.branch.toJSON(),
  });
}

export type SerializedResourceMergeEvent = SerializedBaseEvent & {
  type: typeof ResourceMergeEvent.type;
  database: SerializedDatabaseDescriptor;
  branch: SerializedBranchDescriptor;
};

export type SerializedResourceEvent =
  | SerializedResourceGetSizeEvent
  | SerializedResourceGetHashEvent
  | SerializedResourceGetMetadataEvent
  | SerializedResourceSetMetadataEvent
  | SerializedResourceGetContentsEvent
  | SerializedResourceSetContentsEvent
  | SerializedResourceQueryEvent
  | SerializedResourceCloseEvent
  | SerializedResourceSnapshotEvent
  | SerializedResourceRestoreEvent
  | SerializedResourceBranchEvent
  | SerializedResourceMergeEvent;

export type ResourceEventType =
  | typeof ResourceGetSizeEvent.type
  | typeof ResourceGetHashEvent.type
  | typeof ResourceGetMetadataEvent.type
  | typeof ResourceSetMetadataEvent.type
  | typeof ResourceGetContentsEvent.type
  | typeof ResourceSetContentsEvent.type
  | typeof ResourceQueryEvent.type
  | typeof ResourceCloseEvent.type
  | typeof ResourceSnapshotEvent.type
  | typeof ResourceRestoreEvent.type
  | typeof ResourceBranchEvent.type
  | typeof ResourceMergeEvent.type;

export interface ResourceEventMap {
  [ResourceGetSizeEvent.type]: (event: ResourceGetSizeEvent) => void;
  [ResourceGetHashEvent.type]: (event: ResourceGetHashEvent) => void;
  [ResourceGetMetadataEvent.type]: (event: ResourceGetMetadataEvent) => void;
  [ResourceSetMetadataEvent.type]: (event: ResourceSetMetadataEvent) => void;
  [ResourceGetContentsEvent.type]: (event: ResourceGetContentsEvent) => void;
  [ResourceSetContentsEvent.type]: (event: ResourceSetContentsEvent) => void;
  [ResourceQueryEvent.type]: (event: ResourceQueryEvent) => void;
  [ResourceCloseEvent.type]: (event: ResourceCloseEvent) => void;
  [ResourceSnapshotEvent.type]: (event: ResourceSnapshotEvent) => void;
  [ResourceRestoreEvent.type]: (event: ResourceRestoreEvent) => void;
  [ResourceBranchEvent.type]: (event: ResourceBranchEvent) => void;
  [ResourceMergeEvent.type]: (event: ResourceMergeEvent) => void;
}
