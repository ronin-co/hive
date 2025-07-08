import type {
  Auth,
  ErrorEvent,
  Logger,
  Selector,
  Storage,
  Trace,
} from '@sqlite-engine/sdk';
import { createFactory } from 'hono/factory';

export type Bindings = {
  storage: Storage;
  logger?: Logger | null | undefined;
  auth?: Auth | null | undefined;
  onError?: ((event: ErrorEvent) => void) | null | undefined;
};

export type Variables = {
  trace: Trace;
  resource: Selector | null;
};

export const factory = createFactory<{ Bindings: Bindings; Variables: Variables }>();
