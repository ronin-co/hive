import type { Auth, ErrorEvent, Logger, Selector, Storage, Trace } from '@hive/sdk';
import type { WebSocketServer } from '@hive/sockets';
import { createFactory } from 'hono/factory';

export type Bindings = {
  storage: Storage;
  logger: Logger | null;
  auth: Auth | null;
  ws: WebSocketServer | null;
  onError: ((event: ErrorEvent) => void) | null;
};

export type Variables = {
  trace: Trace;
  resource: Selector | null;
};

export const factory = createFactory<{ Bindings: Bindings; Variables: Variables }>();
