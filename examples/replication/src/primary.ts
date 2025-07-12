import { BunDriver } from '@hive/bun-driver';
import { ConsoleLogger } from '@hive/console-logger';
import { MemoryStorage } from '@hive/memory-storage';
import { Server } from '@hive/server';
import { Hive } from 'hive';

const logger = new ConsoleLogger();

const hive = new Hive({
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
  storage: hive.storage,
  sockets: {
    events: hive.events,
  },
  port: 3000,
}).start();

process.on('SIGINT', async () => {
  await hive.stop();
  server.stop();

  process.exit(0);
});
