import type { Auth } from '@hive/sdk/auth';
import type { UnexpectedErrorEvent } from '@hive/sdk/events';
import type { Logger } from '@hive/sdk/logger';
import type { Trace } from '@hive/sdk/operation';
import type { Selector } from '@hive/sdk/selector';
import type { Storage } from '@hive/sdk/storage';
import { createFactory } from 'hono/factory';
import type { Server } from '@/index';

export type Bindings = {
  storage: Storage;
  logger: Logger | null;
  auth: Auth | null;
  onError: ((event: UnexpectedErrorEvent) => void) | null;
  server: Server;
};

export type Variables = {
  trace: Trace;
  resource: Selector | null;
  'api-version': string;
  token: string | null;
};

export const factory = createFactory<{ Bindings: Bindings; Variables: Variables }>();
