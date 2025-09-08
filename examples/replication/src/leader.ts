import { Hive } from 'hive';
import { api } from 'hive/api';
import { BunDriver } from 'hive/bun-driver';
import { MemoryStorage } from 'hive/memory-storage';
import { Server } from 'hive/server';

const hive = new Hive({
  logger: console,
  storage: ({ events }) =>
    new MemoryStorage({
      logger: console,
      events,
      driver: new BunDriver({
        logger: console,
      }),
    }),
});

const server = await new Server({
  logger: console,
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
