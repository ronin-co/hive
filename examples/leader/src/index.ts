import { Hive } from 'hive';
import { api } from 'hive/api';
import { BunDriver } from 'hive/bun-driver';
import { DiskStorage } from 'hive/disk-storage';
import { Server } from 'hive/server';
import { StaticAuth } from 'hive/static-auth';

const hive = new Hive({
  logger: console,
  storage: ({ logger, events }) =>
    new DiskStorage({
      logger,
      events,
      dir: '.state',
      driver: new BunDriver(),
    }),
});

const apiKey = import.meta.env.API_KEY ?? crypto.randomUUID();

const server = await new Server({
  logger: console,
  storage: hive.storage,
  events: hive.events,
  port: 3000,
  auth: new StaticAuth([apiKey]),
  route: (router) => router.route('/api', api()),
}).start();

console.info(`api key: ${apiKey}`);

process.on('SIGINT', async () => {
  await hive.stop();
  server.stop();

  process.exit(0);
});
