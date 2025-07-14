import { BunDriver } from '@hive/bun-driver';
import { MemoryStorage } from '@hive/memory-storage';
import { Selector } from '@hive/sdk';
import { SnapshotManager } from '@hive/snapshots';
import { Hive } from 'hive';

const hive = new Hive({
  storage: new MemoryStorage({
    driver: new BunDriver(),
  }),
});

const snapshots = new SnapshotManager({
  storage: hive.storage,
  events: hive.events,

  // Automatically create new Snapshots every hour.
  schedule: '0 * * * *',

  // Automatically delete Snapshots older than 30 days.
  retention: {
    maxAge: 1_000 * 60 * 60 * 24 * 30,
  },
});

// 1. Create a new Database.
const db = new Selector({
  type: 'database',
  id: 'my-database',
});

await hive.create(db);

// 2. Manually create a Snapshot of the Database.
const snapshot = await snapshots.create(db);

// 3. List the Snapshot.
await hive.list({
  parent: db,
});

// 4. Delete the Snapshot.
await hive.delete(snapshot);
