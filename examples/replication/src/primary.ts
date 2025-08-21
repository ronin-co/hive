import { Hive } from 'hive';
import { api } from 'hive/api';
import { BunDriver } from 'hive/bun-driver';
import { ConsoleLogger } from 'hive/console-logger';
import { MemoryStorage } from 'hive/memory-storage';
import { Server } from 'hive/server';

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

const server = await new Server({
  logger,
  storage: hive.storage,
  events: hive.events,
  port: 3000,
  route: (router) => router.route('/api', api()),
}).start();

process.on('SIGINT', async () => {
  await hive.stop();
  server.stop();

  process.exit(0);
});
