import { Selector } from '@hive/sdk';
import { Hive } from 'hive';
import { api, client } from 'hive/api';
import { convertResponse } from 'hive/api/response';
import { BunDriver } from 'hive/bun-driver';
import { ConsoleLogger } from 'hive/console-logger';
import { MemoryStorage } from 'hive/memory-storage';
import { Server } from 'hive/server';

const hive = new Hive({
  logger: new ConsoleLogger(),
  storage: ({ logger, events }) =>
    new MemoryStorage({
      logger,
      events,
      driver: new BunDriver(),
    }),
});

const server = await new Server({
  logger: hive.logger,
  events: hive.events,
  storage: hive.storage,
  extend: (router) => router.route('/api', api),
}).start();

await client(`http://localhost:${server.port}/api`)
  .v1.resources.$put(
    {},
    {
      init: {
        body: JSON.stringify({
          resource: new Selector({
            type: 'database',
            id: crypto.randomUUID(),
          }).key,
        }),
      },
      headers: {
        'Content-Type': 'application/json',
      },
    },
  )
  .then(convertResponse);

process.on('SIGINT', async () => {
  // Shut down the Server instance.
  await server.stop();

  // Shut down the Hive instance.
  await hive.stop();

  process.exit(0);
});
