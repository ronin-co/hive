import { Hive } from 'hive';
import { api } from '@hive/api';
// import { ui } from '@/index';
import { ui } from '@hive/ui';
import { BunDriver } from '@hive/bun-driver';
import { DiskStorage } from '@hive/disk-storage';
import { Server } from '@hive/server';

// 1. Create a Hive instance.
const hive = new Hive({
  storage: ({ events }) =>
    new DiskStorage({
      events,
      driver: new BunDriver(),
      dir: './cache',
    }),
});

// 2. Create a Server instance.
const server = await new Server({
  events: hive.events,
  storage: hive.storage,
  // 3. Add API and UI routes.
  route: (router) => {
    router.route('/api', api);
    router.route('/', ui);
  },
}).start();

// for (let i = 0; i < 10; i++) {
//   const ns = await hive.create(new Namespace({ id: Bun.randomUUIDv7() }));

//   for (let j = 0; j < 10; j++) {
//     const db = await hive.create(new Database({ id: Bun.randomUUIDv7(), parent: ns }));

//     for (let k = 0; k < 10; k++) {
//       await hive.create(
//         new Database({ id: Bun.randomUUIDv7(), parent: db, type: 'snapshot' }),
//       );
//     }
//   }
// }

// 5. Shut down gracefully.
process.on('SIGINT', async () => {
  await server.stop();
  await hive.stop();
  process.exit(0);
});
