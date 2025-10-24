import { Hive } from 'hive';
import { api } from 'hive/api';
import { BunDriver } from 'hive/bun-driver';
import { ReplicationStorage } from 'hive/replication-storage';
import { Server } from 'hive/server';

const hive = new Hive({
  logger: console,
  driver: new BunDriver(),
  storage: new ReplicationStorage({
    remote: import.meta.env.LEADER_API_HOST ?? 'http://localhost:3000/api',
    token: import.meta.env.LEADER_API_KEY,
    dir: '.state',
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
