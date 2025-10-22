import { Database, Hive } from 'hive';
import { RemoteStorage } from 'hive/remote-storage';

const SAMPLES = 1_000;

const hive = await new Hive({
  logger: console,
  storage: new RemoteStorage({
    remote: 'http://localhost:3000/api',
    transport: 'ws',
  }),
}).start();

const { resource: db } = await hive.create(new Database({ id: 'main' }));

await db.query(['CREATE TABLE samples (id TEXT PRIMARY KEY, seq INTEGER);']);

for (let i = 0; i < SAMPLES; i++) {
  db.query([
    {
      sql: 'INSERT INTO samples (id, seq) VALUES (?, ?);',
      params: [crypto.randomUUID(), i],
    },
  ]);
}

const samples = await db
  .query<[{ id: string; seq: number }]>(['SELECT * FROM samples;'])
  .then(([{ rows }]) => rows);

// Ensure all samples were inserted in the correct order.
for (let i = 0; i < samples.length; i++) {
  if (samples[i]!.seq !== i) {
    throw new Error(`Sample ${samples[i]!.id} was inserted in the wrong order.`);
  }
}

console.log(`All ${SAMPLES} samples were inserted in the correct order.`);
