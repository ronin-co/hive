import { BunDriver } from '@sqlite-engine/bun-driver';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import { SnapshotManager } from '@sqlite-engine/snapshots';
import { Engine, Selector } from 'sqlite-engine';

const engine = new Engine({
  storage: new MemoryStorage({
    driver: new BunDriver(),
  }),
});

const snapshots = new SnapshotManager({
  storage: engine.storage,
  events: engine.events,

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

await engine.create(db);

// 2. Manually create a Snapshot of the Database.
const snapshot = await snapshots.create(db);

// 3. List the Snapshot.
await engine.list({
  parent: db,
});

// 4. Delete the Snapshot.
await engine.delete(snapshot);
