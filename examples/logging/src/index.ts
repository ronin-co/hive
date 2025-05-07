import { BunDriver } from '@sqlite-engine/bun-driver';
import { ConsoleLogger } from '@sqlite-engine/console-logger';
import { LokiLogger } from '@sqlite-engine/loki-logger';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import { SplitLogger } from '@sqlite-engine/split-logger';
import { Engine } from 'sqlite-engine';

const logger = new SplitLogger([
  new ConsoleLogger(),
  new LokiLogger({
    host: 'https://loki.acme.co',
  }),
]);

const engine = new Engine({
  logger,
  storage: new MemoryStorage({
    logger,
    driver: new BunDriver({
      logger,
    }),
  }),
});

await engine.create({ type: 'database', id: crypto.randomUUID() });

process.on('SIGINT', async () => {
  await engine.stop();
  await logger.stop();

  process.exit(0);
});
