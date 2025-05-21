import { BranchManager } from '@sqlite-engine/branches';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import { Engine } from 'sqlite-engine';

const engine = new Engine({
  storage: new MemoryStorage({
    driver: new BunDriver(),
  }),
});

const branches = new BranchManager({
  storage: engine.storage,
  events: engine.events,
});

const database = await engine.create({
  type: 'database',
  id: 'my-database',
});

// Create a new Branch of a Database.
const branch = await branches.create(database.selector);

// List all Branches of a Database.
await branches.list(database.selector);

// Merge a Branch into a Database.
await branches.merge(branch.selector, database.selector);

// Delete a Branch.
await branches.delete(branch.selector);
