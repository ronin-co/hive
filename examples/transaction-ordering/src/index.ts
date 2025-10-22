import { rmdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Hive } from 'hive';
import { api } from 'hive/api';
import { BunDriver } from 'hive/bun-driver';
import { DiskStorage } from 'hive/disk-storage';
import { Server } from 'hive/server';

const hive = await new Hive({
  logger: console,
  driver: new BunDriver(),
  storage: new DiskStorage({
    dir: '.state',
  }),
}).start();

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

  // Clean up the temporary directory.
  await rmdir(resolve('.state'), { recursive: true });

  process.exit(0);
});
