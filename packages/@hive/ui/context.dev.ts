import { BunDriver } from '@hive/bun-driver';
import { Hive } from '@hive/hive';
import { MemoryStorage } from '@hive/memory-storage';
import type { Server } from '@hive/server';
import type { Bindings } from '@hive/server/factory';

const hive = new Hive({
  storage: ({ events }) =>
    new MemoryStorage({
      events,
      driver: new BunDriver(),
    }),
});

export const getContext: Bindings = {
  logger: hive.logger,
  auth: null,
  storage: hive.storage,
  onError: hive.onError,
  server: null as unknown as Server,
};
