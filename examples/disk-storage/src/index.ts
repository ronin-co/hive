import { BunDriver } from '@sqlite-engine/bun-driver';
import { ConsoleLogger } from '@sqlite-engine/console-logger';
import { DiskStorage } from '@sqlite-engine/disk-storage';
import { Engine } from 'sqlite-engine';

const logger = new ConsoleLogger();

const engine = new Engine({
  storage: ({ events }) =>
    new DiskStorage({
      driver: new BunDriver(),
      dir: './state',
      events,
      logger,
    }),
});

const db = await engine.create({
  type: 'database',
  id: 'my-database',
});

await db.query({
  statements: ['SELECT 1;'],
});
