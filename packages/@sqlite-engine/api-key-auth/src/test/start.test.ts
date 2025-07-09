import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import { Selector } from '@sqlite-engine/sdk';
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
        .query<[{ name: string; sql: string }]>({
          statements: [
            {
              sql: "SELECT * FROM sqlite_master WHERE type = 'table';",
              params: [],
            },
          ],
        })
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

    const selector = new Selector({ type: 'database', id: 'api-keys' });

    await storage.create(selector);

    await storage.query(selector, {
      statements: [KEYS_TABLE_SCHEMA],
      raw: false,
      transaction: 'DEFERRED',
    });

    await storage.query(selector, {
      statements: [
        {
          sql: 'INSERT INTO keys (key, scope, created_at, expires_at) VALUES (?, ?, ?, ?)',
          params: ['test', null, Date.now(), null],
        },
      ],
      raw: false,
      transaction: 'DEFERRED',
    });

    // Test --------------------------------------------------------------------

    // Assert that `start` resolves the created Database.
    const database = await keys.start();

    // Assert that the Database has been correctly initialized.
    expect(
      await database
        .query<[{ name: string; sql: string }]>({
          statements: [
            {
              sql: "SELECT * FROM sqlite_master WHERE type = 'table';",
              params: [],
            },
          ],
        })
        .then(([{ rows }]) => rows.find((row) => row.name === 'keys')),
    ).toBeDefined();

    // Assert that the existing API Key has not been overridden.
    expect(
      await database
        .query<[Key]>({
          statements: [
            {
              sql: 'SELECT * FROM keys WHERE key = ?',
              params: ['test'],
            },
          ],
        })
        .then(([{ rows }]) => rows),
    ).toEqual([
      {
        id: expect.any(Number),
        key: 'test',
        scope: null,
        created_at: expect.any(Number),
        expires_at: null,
      },
    ]);
  });
});
