import { Hive } from 'hive';
import { api } from 'hive/api';
import { ApiKeyAuth } from 'hive/api-key-auth';
import { BunDriver } from 'hive/bun-driver';
import { MemoryStorage } from 'hive/memory-storage';
import { Server } from 'hive/server';
import { ui } from 'hive/ui';

// 1. Create a Hive instance.
const hive = new Hive({
  storage: ({ events }) =>
    new MemoryStorage({
      events,
      driver: new BunDriver(),
    }),
});

// 2. Create a Server instance.
const server = await new Server({
  events: hive.events,
  storage: hive.storage,
  auth: new ApiKeyAuth({
    logger: hive.logger,
    storage: hive.storage,
  }),
  // 3. Add API and UI routes.
  route: (router) => {
    router.route('/api', api());
    router.route('/', ui());
  },
}).start();

console.info(
  `api token: ${await server
    .auth!.create({
      name: 'test',
      scope: null,
      expiresAt: null,
    })
    .then((key) => key.token)}`,
);

// 4. Shut down gracefully.
process.on('SIGINT', async () => {
  await server.stop();
  await hive.stop();
  process.exit(0);
});
