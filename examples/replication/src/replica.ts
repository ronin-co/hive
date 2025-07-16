import { Hive } from 'hive';
import { api } from 'hive/api';
import { BunDriver } from 'hive/bun-driver';
import { ConsoleLogger } from 'hive/console-logger';
import { MemoryStorage } from 'hive/memory-storage';
import { RemoteStorage } from 'hive/remote-storage';
import { Server } from 'hive/server';

const logger = new ConsoleLogger();

const hive = new Hive({
  logger,
  storage: new RemoteStorage({
    logger,
    remote: {
      host: 'http://localhost:3000',
    },
    cache: ({ logger }) =>
      new MemoryStorage({
        logger,
        driver: new BunDriver(),
      }),
  }),
});

const server = new Server({
  logger,
  storage: hive.storage,
  events: hive.events,
  port: 3001,
  extend: (router) => router.route('/api', api),
}).start();

process.on('SIGINT', async () => {
  await hive.stop();
  server.stop();

  process.exit(0);
});
