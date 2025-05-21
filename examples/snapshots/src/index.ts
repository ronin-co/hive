import { BunDriver } from '@sqlite-engine/bun-driver';
import { ConsoleLogger } from '@sqlite-engine/console-logger';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import { SnapshotManager } from '@sqlite-engine/snapshots';
import { Engine } from 'sqlite-engine';

const logger = new ConsoleLogger();

const engine = new Engine({
  logger,
  storage: new MemoryStorage({
    logger,
    driver: new BunDriver(),
  }),
});

const snapshots = new SnapshotManager({
  logger,
  storage: engine.storage,
  events: engine.events,

  // Create a new Snapshot every hour.
  schedule: '0 * * * *',
});

process.on('SIGINT', async () => {
  await snapshots.stop();
  await engine.stop();

  process.exit(0);
});
