import { Database, Hive, Namespace } from 'hive';
import { api } from 'hive/api';
import { BunDriver } from 'hive/bun-driver';
import { DiskStorage } from 'hive/disk-storage';
import { RemoteStorage } from 'hive/remote-storage';
import { Server } from 'hive/server';

const _SAMPLES = 1_000;

const hive = await new Hive({
  logger: console,
  driver: new BunDriver(),
  storage: new RemoteStorage({
    // remote: 'http://localhost:3000/api',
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
  route: (router) => router.route('/api', api()),
}).start();

const { resource: db } = await hive.get(
  new Database({ id: 'main', parent: new Namespace({ id: 'ronin' }) }),
);

console.log(db);

// const { resource: db } = await hive.create(new Database({ id: 'another-test' }));

// await db.query(['CREATE TABLE samples (id TEXT PRIMARY KEY, seq INTEGER);']);

// for (let i = 0; i < SAMPLES; i++) {
//   db.query([
//     {
//       sql: 'INSERT INTO samples (id, seq) VALUES (?, ?);',
//       params: [crypto.randomUUID(), i],
//     },
//   ]);
// }

// const samples = await db
//   .query<[{ id: string; seq: number }]>(['SELECT * FROM samples;'])
//   .then(([{ rows }]) => rows);

// // Ensure all samples were inserted in the correct order.
// for (let i = 0; i < samples.length; i++) {
//   if (samples[i]!.seq !== i) {
//     throw new Error(`Sample ${samples[i]!.id} was inserted in the wrong order.`);
//   }
// }

// console.log(`All ${SAMPLES} samples were inserted in the correct order.`);
