import { BunDriver } from '@sqlite-engine/bun-driver';
import { ConsoleLogger } from '@sqlite-engine/console-logger';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import { Server } from '@sqlite-engine/server';
import { Engine } from 'sqlite-engine';

const logger = new ConsoleLogger();

const engine = new Engine({
  storage: new MemoryStorage({
    driver: new BunDriver(),
  }),
});

new Server({
  logger,
  storage: engine.storage,
  port: 3000,
}).start();
