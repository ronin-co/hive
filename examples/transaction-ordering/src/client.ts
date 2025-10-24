import { Database, Hive, Namespace } from 'hive';
import { BunDriver } from 'hive/bun-driver';
import { RemoteStorage } from 'hive/remote-storage';

const hive = await new Hive({
  logger: console,
  driver: new BunDriver(),
  storage: new RemoteStorage({
    remote: 'http://localhost:3000/api',
    transport: 'ws',
  }),
}).start();

const { resource: db } = await hive.get(
  new Database({ id: 'benchmark', parent: new Namespace({ id: 'juri' }) }),
);

console.log(db);

await db.query([
  'CREATE TABLE IF NOT EXISTS samples (id TEXT PRIMARY KEY, seq INTEGER);',
]);

// while (true) {
//   await db.query([
//     {
//       sql: 'INSERT INTO samples (id, seq) VALUES (?, ?);',
//       params: [crypto.randomUUID(), Date.now()],
//     },
//   ]);
// }
