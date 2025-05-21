import { BunDriver } from '@sqlite-engine/bun-driver';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import { SnapshotManager } from '@sqlite-engine/snapshots';
import { Engine } from 'sqlite-engine';

const engine = new Engine({
  storage: new MemoryStorage({
    driver: new BunDriver(),
  }),
});

const snapshots = new SnapshotManager({
  storage: engine.storage,
  events: engine.events,

  // Automatically create new Snapshots every hour.
  creation: {
    schedule: '0 * * * *',
  },

  // Automatically delete Snapshots older than 30 days.
  retention: {
    maxAge: 1_000 * 60 * 60 * 24 * 30,
  },
});

const database = await engine.create({
  type: 'database',
  id: 'my-database',
});

// Create a Snapshot of a Database.
const snapshot = await snapshots.create(database.selector);

// List all Snapshots of a Database.
await snapshots.list(database.selector);

// Restore a Snapshot to a Database.
await snapshots.restore(snapshot.selector, database.selector);

// Delete a Snapshot.
await snapshots.delete(snapshot.selector);
