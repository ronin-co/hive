# Example: SplitLogger

This example demonstrates how to make use of the `SplitLogger` to both forward logs to a `ConsoleLogger` and a `LokiLogger` instance.

## Run Example

```bash
bun run src/index.ts
```

## Code

```ts
import { Database, Hive } from 'hive';
import { BunDriver } from 'hive/bun-driver';
import { ConsoleLogger } from 'hive/console-logger';
import { LokiLogger } from 'hive/loki-logger';
import { MemoryStorage } from 'hive/memory-storage';
import { SplitLogger } from 'hive/split-logger';

// Configure the LokiLogger separately.
const loki = new LokiLogger({
  host: 'https://loki.acme.co',
});

const hive = new Hive({
  logger: new SplitLogger([new ConsoleLogger(), loki]),
  storage: ({ logger }) =>
    new MemoryStorage({
      logger, // < `SplitLogger`
      driver: new BunDriver({
        logger, // < `SplitLogger`
      }),
    }),
});

const db = await hive.create(new Database());

await db.query([
  'CREATE TABLE users (id TEXT PRIMARY KEY, handle TEXT);',
  {
    sql: 'INSERT INTO users (id, handle) VALUES (?, ?);',
    params: [crypto.randomUUID(), 'juri'],
  },
]);

process.on('SIGINT', async () => {
  // Shut down the Hive instance.
  await stop();

  // Shut down the LokiLogger.
  await loki.stop();

  process.exit(0);
});
```