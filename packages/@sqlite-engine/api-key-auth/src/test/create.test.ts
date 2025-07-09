import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import { Selector } from '@sqlite-engine/sdk';
import { ApiKeyAuth, type Key } from '@/index';

describe('ApiKeyAuth', () => {
  test('create({ scope: null, expires: null })', async () => {
    // Setup -------------------------------------------------------------------

    const keys = new ApiKeyAuth({
      storage: new MemoryStorage({
        driver: new BunDriver(),
      }),
    });

    // Test --------------------------------------------------------------------

    // Assert that `create` resolves an API Key.
    const key = await keys.create();
    expect(key).toBeString();

    // Assert that the API Key has been correctly inserted into the Database.
    expect(
      await keys
        .database!.query<[Key]>({
          statements: [
            {
              sql: 'SELECT * FROM keys WHERE key = ?',
              params: [key],
            },
          ],
        })
        .then(([{ rows }]) => rows),
    ).toEqual([
      {
        id: expect.any(Number),
        key,
        scope: null,
        created_at: expect.any(Number),
        expires_at: null,
      },
    ]);
  });

  test('create({ scope: Selector, expires: null })', async () => {
    // Setup -------------------------------------------------------------------

    const keys = new ApiKeyAuth({
      storage: new MemoryStorage({
        driver: new BunDriver(),
      }),
    });

    // Test --------------------------------------------------------------------

    const scope = new Selector({ type: 'database', id: 'api-keys' });

    // Assert that `create` resolves an API Key.
    const key = await keys.create({ scope });
    expect(key).toBeString();

    // Assert that the API Key has been correctly inserted into the Database.
    expect(
      await keys
        .database!.query<[Key]>({
          statements: [
            {
              sql: 'SELECT * FROM keys WHERE key = ?',
              params: [key],
            },
          ],
        })
        .then(([{ rows }]) => rows),
    ).toEqual([
      {
        id: expect.any(Number),
        key,
        scope: scope.key,
        created_at: expect.any(Number),
        expires_at: null,
      },
    ]);
  });

  test('create({ scope: null, expires: Date })', async () => {
    // Setup -------------------------------------------------------------------

    const keys = new ApiKeyAuth({
      storage: new MemoryStorage({
        driver: new BunDriver(),
      }),
    });

    // Test --------------------------------------------------------------------

    const expires = new Date(Date.now() + 1000);

    // Assert that `create` resolves an API Key.
    const key = await keys.create({ expires });
    expect(key).toBeString();

    // Assert that the API Key has been correctly inserted into the Database.
    expect(
      await keys
        .database!.query<[Key]>({
          statements: [
            {
              sql: 'SELECT * FROM keys WHERE key = ?',
              params: [key],
            },
          ],
        })
        .then(([{ rows }]) => rows),
    ).toEqual([
      {
        id: expect.any(Number),
        key,
        scope: null,
        created_at: expect.any(Number),
        expires_at: expires.getTime(),
      },
    ]);
  });

  test('create({ scope: Selector, expires: Date })', async () => {
    // Setup -------------------------------------------------------------------

    const keys = new ApiKeyAuth({
      storage: new MemoryStorage({
        driver: new BunDriver(),
      }),
    });

    // Test --------------------------------------------------------------------

    const scope = new Selector({ type: 'database', id: 'api-keys' });
    const expires = new Date(Date.now() + 1000);

    // Assert that `create` resolves an API Key.
    const key = await keys.create({ scope, expires });
    expect(key).toBeString();

    // Assert that the API Key has been correctly inserted into the Database.
    expect(
      await keys
        .database!.query<[Key]>({
          statements: [
            {
              sql: 'SELECT * FROM keys WHERE key = ?',
              params: [key],
            },
          ],
        })
        .then(([{ rows }]) => rows),
    ).toEqual([
      {
        id: expect.any(Number),
        key,
        scope: scope.key,
        created_at: expect.any(Number),
        expires_at: expires.getTime(),
      },
    ]);
  });
});
