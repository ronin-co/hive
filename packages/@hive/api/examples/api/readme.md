# Example: API

This example demonstrates how to expose a Hive instance via the REST API provided by the `hive/api` package, and how to interact with it using its fully type-inferred client.

## Run Example

```bash
bun run src/index.ts
```

## Code

```ts
import { Hive } from 'hive';
import { api, client } from 'hive/api';
import { parseApiResponse } from 'hive/api/response';
import { BunDriver } from 'hive/bun-driver';
import { MemoryStorage } from 'hive/memory-storage';
import { Server } from 'hive/server';

// 1. Create a Hive instance.
const hive = new Hive({
  storage: ({ events }) =>
    new MemoryStorage({
      events,
      driver: new BunDriver(),
    }),
});

// 2. Create a Server instance.
const server = await new Server({
  events: hive.events,
  storage: hive.storage,
  // 3. Add API routes.
  route: (router) => router.route('/api', api()),
}).start();

// 4. Consume via client.
await client(`http://localhost:${server.port}/api`)
  .v1.resources.$put(
    {},
    {
      init: {
        body: JSON.stringify({
          resource: 'db:main',
        }),
      },
      headers: {
        'Content-Type': 'application/json',
      },
    },
  )
  .then(parseApiResponse);

// 5. Shut down gracefully.
process.on('SIGINT', async () => {
  await server.stop();
  await hive.stop();
  process.exit(0);
});

```