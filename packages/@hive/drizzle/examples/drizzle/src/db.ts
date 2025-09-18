import { Database, Hive } from 'hive';
import { BunDriver } from 'hive/bun-driver';
import { DiskStorage } from 'hive/disk-storage';
import { ResourceNotFoundError } from 'hive/sdk/errors';

// The following code is exported outside of `src/index.ts` so that it can be
// consumed by both the service as well as the `drizzle:migrate` script
// (scripts/migrate.ts).

export const hive = new Hive({
  driver: new BunDriver(),
  storage: new DiskStorage({
    dir: '.state',
  }),
});

/**
 * Database to use. Will be created if it doesn't exist.
 */
export const { resource: db } = await hive
  .get(new Database({ id: 'example-database' }))
  .catch((err) => {
    if (err instanceof ResourceNotFoundError)
      return hive.create(new Database({ id: 'example-database' }));

    throw err;
  });
