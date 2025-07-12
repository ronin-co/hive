import { BunDriver } from '@hive/bun-driver';
import { ConsoleLogger } from '@hive/console-logger';
import { MemoryStorage } from '@hive/memory-storage';
import { RemoteStorage } from '@hive/remote-storage';
import { Server } from '@hive/server';
import { Hive } from 'hive';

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
  port: 3001,
}).start();

process.on('SIGINT', async () => {
  await hive.stop();
  server.stop();

  process.exit(0);
});
