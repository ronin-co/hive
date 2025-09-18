import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@hive/bun-driver';
import { ResourceNotFoundError } from '@hive/sdk/errors';
import { EventEmitter, type EventMap } from '@hive/sdk/events';
import { Selector } from '@hive/sdk/selector';
import { MemoryStorage } from '@/index';

describe('MemoryStorage', () => {
  test('query(Database, Transaction (read))', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new MemoryStorage();

    await storage.start({ driver, events });

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await storage.create(selector);

    // Test --------------------------------------------------------------------

    // Assert that `query` returns the expected results.
    expect(
      await storage.query<[{ 1: number }]>(selector, {
        statements: [{ sql: 'SELECT 1', params: null, method: 'all' }],
        mode: 'DEFERRED',
      }),
    ).toEqual([
      { statement: { sql: 'SELECT 1', params: null, method: 'all' }, rows: [{ 1: 1 }] },
    ]);

    // Assert that the Resource has not been modified.
    expect(await storage.getMetadata(selector)).toEqual({
      key: selector.key,
      type: 'database',
      parent: null,
      indexedAt: expect.any(Date),
      size: expect.any(Number),
      createdAt: expect.any(Date),
      modifiedAt: null,
    });
  });

  test('query(Database, Transaction (write))', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new MemoryStorage();

    await storage.start({ driver, events });

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await storage.create(selector);

    // Test --------------------------------------------------------------------

    // Assert that `query` returns the expected results.
    expect(
      await storage.query<[{ 1: number }]>(selector, {
        statements: [
          { sql: 'CREATE TABLE samples (sample TEXT);', params: null, method: 'all' },
        ],
        mode: 'DEFERRED',
      }),
    ).toEqual([
      {
        statement: {
          sql: 'CREATE TABLE samples (sample TEXT);',
          params: null,
          method: 'all',
        },
        rows: [],
      },
    ]);

    // Assert that the Resource has been modified.
    expect(await storage.getMetadata(selector)).toEqual({
      key: selector.key,
      type: 'database',
      parent: null,
      indexedAt: expect.any(Date),
      size: expect.any(Number),
      createdAt: expect.any(Date),
      modifiedAt: expect.any(Date),
    });
  });

  test('query(Database (missing), Transaction (read))', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new MemoryStorage();

    await storage.start({ driver, events });

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    // Test --------------------------------------------------------------------

    // Assert that `query` rejects with a `ResourceNotFoundError`.
    expect(
      storage.query<[{ 1: number }]>(selector, {
        statements: [{ sql: 'SELECT 1', params: null, method: 'all' }],
        mode: 'DEFERRED',
      }),
    ).rejects.toThrow(ResourceNotFoundError);
  });

  test('query(Database (missing), Transaction (write))', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new MemoryStorage();

    await storage.start({ driver, events });

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    // Test --------------------------------------------------------------------

    // Assert that `query` rejects with a `ResourceNotFoundError`.
    expect(
      storage.query<[{ 1: number }]>(selector, {
        statements: [
          { sql: 'CREATE TABLE samples (sample TEXT);', params: null, method: 'all' },
        ],
        mode: 'DEFERRED',
      }),
    ).rejects.toThrow(ResourceNotFoundError);
  });
});
