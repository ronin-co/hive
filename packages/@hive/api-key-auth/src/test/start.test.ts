import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@hive/bun-driver';
import { MemoryStorage } from '@hive/memory-storage';
import { Selector } from '@hive/sdk/selector';
import { uuidv7 } from 'uuidv7';
import { ApiKeyAuth, KEYS_TABLE_SCHEMA, type Key } from '@/index';

describe('ApiKeyAuth', () => {
  test('start()', async () => {
    // Setup -------------------------------------------------------------------

    const keys = new ApiKeyAuth({
      storage: new MemoryStorage({
        driver: new BunDriver(),
      }),
    });

    // Test --------------------------------------------------------------------

    // Assert that `start` resolves the created Database.
    const database = await keys.start();

    // Assert that the Database has been correctly initialized.
    expect(
      await database
        .query<[{ name: string; sql: string }]>([
          {
            sql: "SELECT * FROM sqlite_master WHERE type = 'table';",
            params: [],
          },
        ])
        .then(([{ rows }]) => rows.find((row) => row.name === 'keys')),
    ).toBeDefined();
  });

  test('start() (existing database)', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    const keys = new ApiKeyAuth({
      storage,
    });

    const selector = new Selector({ type: 'database', id: '.api-keys' });

    await storage.create(selector);

    await storage.query(selector, {
      statements: [
        {
          sql: KEYS_TABLE_SCHEMA,
          params: [],
          method: 'all',
        },
      ],
      mode: 'DEFERRED',
    });

    const [
      {
        rows: [key],
      },
    ] = await storage.query<[Key]>(selector, {
      statements: [
        {
          sql: 'INSERT INTO keys (name, key, scope, created_at, expires_at) VALUES (?, ?, ?, ?, ?) RETURNING *;',
          params: ['sample api key', uuidv7(), null, Date.now(), null],
          method: 'all',
        },
      ],
      mode: 'DEFERRED',
    });

    // Test --------------------------------------------------------------------

    // Assert that `start` resolves the created Database.
    const database = await keys.start();

    // Assert that the Database has been correctly initialized.
    expect(
      await database
        .query<[{ name: string; sql: string }]>([
          {
            sql: "SELECT * FROM sqlite_master WHERE type = 'table';",
            params: [],
          },
        ])
        .then(([{ rows }]) => rows.find((row) => row.name === 'keys')),
    ).toBeDefined();

    // Assert that the existing API Key has not been overridden.
    expect(
      await database
        .query<[Key]>([
          {
            sql: 'SELECT * FROM keys WHERE key = ?',
            params: [key!.key],
          },
        ])
        .then(([{ rows }]) => rows),
    ).toEqual([
      {
        id: expect.any(Number),
        name: 'sample api key',
        key: expect.any(String),
        scope: null,
        created_at: expect.any(Number),
        expires_at: null,
      },
    ]);
  });
});
