import type { ErrorEvent, Logger, Storage, Trace, Validator } from '@sqlite-engine/sdk';
import { createFactory } from 'hono/factory';

export type Bindings = {
  storage: Storage;
  logger?: Logger | null | undefined;
  validators?: Array<Validator> | null | undefined;
  onError?: ((event: ErrorEvent) => void) | null | undefined;
};

export type Variables = {
  trace: Trace;
};

export const factory = createFactory<{ Bindings: Bindings; Variables: Variables }>();
