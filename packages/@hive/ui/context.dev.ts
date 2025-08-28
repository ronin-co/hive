import { api } from '@hive/api';
import { BunDriver } from '@hive/bun-driver';
import { DiskStorage } from '@hive/disk-storage';
import { Hive } from '@hive/hive';
import { Server } from '@hive/server';

export const hive = new Hive({
  logger: console,
  storage: ({ events }) =>
    new DiskStorage({
      events,
      driver: new BunDriver(),
      dir: '.state/',
    }),
});

export const server = new Server({
  logger: hive.logger,
  storage: hive.storage,
  events: hive.events,
  port: 3000,
  route: (router) => {
    router.route('/api', api());
  },
});

server.start();
