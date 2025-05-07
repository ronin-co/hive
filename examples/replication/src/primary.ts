import { BunDriver } from '@sqlite-engine/bun-driver';
import { ConsoleLogger } from '@sqlite-engine/console-logger';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import { Server } from '@sqlite-engine/server';
import { Engine } from 'sqlite-engine';

const logger = new ConsoleLogger();

const engine = new Engine({
  logger,
  storage: new MemoryStorage({
    logger,
    driver: new BunDriver({
      logger,
    }),
  }),
});

const server = new Server({
  logger,
  storage: engine.storage,
  sockets: {
    events: engine.events,
  },
  port: 3000,
}).start();

process.on('SIGINT', async () => {
  await engine.stop();
  server.stop();

  process.exit(0);
});
