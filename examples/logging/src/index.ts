import { BunDriver } from '@hive/bun-driver';
import { ConsoleLogger } from '@hive/console-logger';
import { LokiLogger } from '@hive/loki-logger';
import { MemoryStorage } from '@hive/memory-storage';
import { SplitLogger } from '@hive/split-logger';
import { Hive } from 'hive';

const logger = new SplitLogger([
  new ConsoleLogger(),
  new LokiLogger({
    host: 'https://loki.acme.co',
  }),
]);

const hive = new Hive({
  logger,
  storage: new MemoryStorage({
    logger,
    driver: new BunDriver({
      logger,
    }),
  }),
});

await hive.create({ type: 'database', id: crypto.randomUUID() });

process.on('SIGINT', async () => {
  await hive.stop();
  await logger.stop();

  process.exit(0);
});
