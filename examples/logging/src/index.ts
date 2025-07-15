import { Hive } from 'hive';
import { BunDriver } from 'hive/bun-driver';
import { ConsoleLogger } from 'hive/console-logger';
import { LokiLogger } from 'hive/loki-logger';
import { MemoryStorage } from 'hive/memory-storage';
import { SplitLogger } from 'hive/split-logger';

const logger = new SplitLogger([
  new ConsoleLogger(),
  new LokiLogger({
    host: 'https://loki.acme.co',
  }),
]);

const hive = new Hive({
  logger,
  storage: ({ logger }) =>
    new MemoryStorage({
      logger,
      driver: new BunDriver({
        logger,
      }),
    }),
});

await hive.create({ type: 'database', id: crypto.randomUUID() });

process.on('SIGINT', async () => {
  // Shut down the Hive instance.
  await hive.stop();

  // Shut down the Loki logger after the Hive instance.
  await (logger.loggers[1] as LokiLogger).stop();

  process.exit(0);
});
