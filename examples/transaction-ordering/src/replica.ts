import { resolve } from 'node:path';
import { writeHeapSnapshot } from 'node:v8';
import { Hive } from 'hive';
import { api } from 'hive/api';
import { BunDriver } from 'hive/bun-driver';
import { DiskStorage } from 'hive/disk-storage';
import { RemoteStorage } from 'hive/remote-storage';
import { Server } from 'hive/server';

const hive = await new Hive({
  logger: console,
  driver: new BunDriver(),
  storage: new RemoteStorage({
    remote: 'https://db-leader.ronin.co/api',
    token: '0199293b-8216-7002-bddd-f619b88ede2b',
    replication: {
      storage: new DiskStorage({ dir: '.replicated' }),
    },
  }),
}).start();

await new Server({
  port: 3000,
  storage: hive.storage,
  events: hive.events,
  route: (router) => {
    router.route('/api', api());
    router.get('/heap', async () => {
      writeHeapSnapshot(resolve(`./snapshots/${Date.now()}.heapsnapshot`));

      return Response.json({
        heap: process.memoryUsage(),
      });
    });
  },
}).start();
