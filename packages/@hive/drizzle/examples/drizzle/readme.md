# Example: Drizzle

This example demonstrates how to easily use Hive in combination with [Drizzle](https://orm.drizzle.team/).

## Run Example

```bash
# Generate migrations.
bun run drizzle:generate

# Apply migrations.
bun run drizzle:migrate

# Run example.
bun run src/index.ts
```

## Code

```ts
import { Hive } from 'hive';
import { api, client } from 'hive/api';
import { parseApiResponse } from 'hive/api/response';
import { BunDriver } from 'hive/bun-driver';
import { DiskStorage } from 'hive/disk-storage';
import { drizzle } from 'hive/drizzle';

// Hive instance persisting state on disk.
const hive = new Hive({
  storage: ({ events }) =>
    new DiskStorage({
      events,
      dir: '.state',
      driver: new BunDriver(),
    }),
});

// Load or create Database.
const db = await hive
  .get(new Database({ id: 'example-database' }))
  .catch((err) => {
    if (err instanceof ResourceNotFoundError)
      return hive.create(new Database({ id: 'example-database' }));

    throw err;
  });

// Create a Drizzle instance.
const client = drizzle(hive, db);

// Define a 'users' table.
const Users = sqliteTable('users', {
  id: text().primaryKey(),
  name: text().notNull(),
  handle: text().notNull().unique(),
});

// Enjoy Drizzle!
await client.insert(Users).values({
  id: crypto.randomUUID(),
  name: crypto.randomUUID(),
  handle: crypto.randomUUID(),
});

// Cleanly stop Hive on SIGINT (Ctrl+C).
process.on('SIGINT', () => hive.stop().then(process.exit(0)));
```