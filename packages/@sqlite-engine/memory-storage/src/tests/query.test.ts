import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@sqlite-engine/bun-driver';
import {
  Resource,
  ResourceNotFoundError,
  Selector,
  SQLITE_FIXTURE,
} from '@sqlite-engine/sdk';
import { MemoryStorage } from '@/index';

describe('MemoryStorage', () => {
  test('query(Selector, Query)', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await storage.create(selector, SQLITE_FIXTURE);

    // Test --------------------------------------------------------------------

    // Assert that querying the Resource returns the expected results.
    expect(
      storage.query<[{ 1: number }]>(selector, {
        statements: ['SELECT 1'],
        transaction: 'DEFERRED',
        raw: false,
      }),
    ).resolves.toEqual([{ statement: 'SELECT 1', rows: [{ 1: 1 }] }]);
  });

  test('query(Selector (non-existing), Query)', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    // Test --------------------------------------------------------------------

    // Assert that querying the Resource rejects with a `ResourceNotFoundError`.
    expect(
      storage.query<[{ 1: number }]>(selector, {
        statements: ['SELECT 1'],
        transaction: 'DEFERRED',
        raw: false,
      }),
    ).rejects.toThrow(ResourceNotFoundError);
  });

  test('query(Resource, Query)', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    const resource = await storage.create(selector, SQLITE_FIXTURE);

    // Assert that querying the Resource returns the expected results.
    expect(
      storage.query<[{ 1: number }]>(resource, {
        statements: ['SELECT 1'],
        transaction: 'DEFERRED',
        raw: false,
      }),
    ).resolves.toEqual([{ statement: 'SELECT 1', rows: [{ 1: 1 }] }]);
  });

  test('query(Resource (non-existing), Query)', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    const resource = new Resource({
      selector: new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      }),
      storage,
    });

    // Test --------------------------------------------------------------------

    // Assert that querying the Resource rejects with a `ResourceNotFoundError`.
    expect(
      storage.query<[{ 1: number }]>(resource, {
        statements: ['SELECT 1'],
        transaction: 'DEFERRED',
        raw: false,
      }),
    ).rejects.toThrow(ResourceNotFoundError);
  });
});
