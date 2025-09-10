import { Hive } from 'hive';
import { api } from 'hive/api';
import { BunDriver } from 'hive/bun-driver';
import { MemoryStorage } from 'hive/memory-storage';
import { RemoteStorage } from 'hive/remote-storage';
import { Server } from 'hive/server';

const hive = new Hive({
  logger: console,
  storage: ({ logger, events }) =>
    new RemoteStorage({
      logger,
      events,
      remote: import.meta.env.LEADER_API_HOST ?? 'http://localhost:3000',
      token: import.meta.env.LEADER_API_KEY,
      replication: {
        storage: new MemoryStorage({
          logger,
          driver: new BunDriver(),
        }),
      },
    }),
});

const server = await new Server({
  logger: console,
  storage: hive.storage,
  events: hive.events,
  port: 3001,
  route: (router) => router.route('/api', api()),
}).start();

process.on('SIGINT', async () => {
  await hive.stop();
  server.stop();

  process.exit(0);
});
