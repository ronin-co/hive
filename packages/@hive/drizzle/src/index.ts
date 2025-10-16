import type { Hive } from '@hive/hive';
import { Selector, type SelectorInput } from '@hive/sdk/selector';
import { sql } from 'drizzle-orm';
import { drizzle as nativeDrizzle } from 'drizzle-orm/sqlite-proxy';
import { migrate as nativeMigrate } from 'drizzle-orm/sqlite-proxy/migrator';

/**
 * Minimal wrapper around `drizzle-orm/sqlite-proxy`, allowing to easily use
 * Hive in combination with Drizzle.
 *
 * @param hive Hive instance the Resource belongs to.
 * @param resource Hive Resource to use.
 *
 * @returns Drizzle instance.
 */
export const drizzle = (
  hive: Hive,
  resource:
    | Selector<'database' | 'snapshot' | 'branch'>
    | SelectorInput<'database' | 'snapshot' | 'branch'>,
) =>
  nativeDrizzle(
    async (sql, params, method) => {
      const selector = resource instanceof Selector ? resource : new Selector(resource);

      try {
        const [{ rows }] = await hive.storage.query<[Array<unknown>]>(selector, {
          mode: 'DEFERRED',
          statements: [
            {
              sql,
              params,
              // Drizzle always expects rows being returned as arrays of values.
              method: method === 'all' ? 'values' : method,
            },
          ],
        });

        return { rows };
      } catch (err) {
        const error = err instanceof Error ? err : new Error(String(err));

        throw error;
      }
    },
    async (batch) => {
      const selector = resource instanceof Selector ? resource : new Selector(resource);

      try {
        const res = await hive.storage.query(selector, {
          mode: 'DEFERRED',
          statements: batch.map(({ sql, params, method }) => ({
            sql,
            params,
            // Drizzle always expects rows being returned as arrays of values.
            method: method === 'all' ? 'values' : method,
          })),
        });

        return res.map(({ rows }) => ({ rows }));
      } catch (err) {
        const error = err instanceof Error ? err : new Error(String(err));

        throw error;
      }
    },
  );

/**
 * Wrapper around `drizzle-orm/sqlite-proxy/migrator`, allowing to easily apply
 * migrations to a Database.
 *
 * @param hive Hive instance the Resource belongs to.
 * @param resource Hive Resource to use.
 * @param options Migration options.
 *
 * @returns Migration result.
 */
export const migrate = (
  hive: Hive,
  resource:
    | Selector<'database' | 'snapshot' | 'branch'>
    | SelectorInput<'database' | 'snapshot' | 'branch'>,
  options: Parameters<typeof nativeMigrate>[2],
) => {
  const client = drizzle(hive, resource);

  return nativeMigrate(
    client,
    async (queries) => {
      const [first, ...rest] = queries;
      if (first === undefined) return;

      await client.batch([
        client.run(sql.raw(first)),
        ...rest.map((q) => client.run(sql.raw(q))),
      ]);
    },
    options,
  );
};

export * from 'drizzle-orm/sqlite-core';
export { sql } from 'drizzle-orm';
