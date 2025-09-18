import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@hive/bun-driver';
import { ResourceNotFoundError } from '@hive/sdk/errors';
import { EventEmitter, type EventMap } from '@hive/sdk/events';
import { Selector } from '@hive/sdk/selector';
import { MemoryStorage } from '@/index';

describe('MemoryStorage', () => {
  test('getMetadata(Database)', async () => {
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

    // Assert that `getMetadata` resolves the expected metadata.
    expect(await storage.getMetadata(selector)).toEqual({
      key: selector.key,
      type: 'database',
      parent: null,
      indexedAt: expect.any(Date),
      size: expect.any(Number),
      createdAt: expect.any(Date),
      modifiedAt: null,
    });

    // Perform a write on the Database.
    await storage.query(selector, {
      statements: [
        { sql: 'CREATE TABLE samples (sample TEXT);', params: null, method: 'all' },
      ],
      mode: 'DEFERRED',
    });

    // Assert that `getMetadata` resolves the expected metadata.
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

  test('getMetadata(Database (missing))', async () => {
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

    // Assert that `getMetadata` rejects with a `ResourceNotFoundError`.
    expect(storage.getMetadata(selector)).rejects.toThrow(ResourceNotFoundError);
  });

  test('getMetadata(Namespace)', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new MemoryStorage();

    await storage.start({ driver, events });

    const selector = new Selector({
      type: 'namespace',
      id: crypto.randomUUID(),
    });

    await storage.create(selector);

    // Test --------------------------------------------------------------------

    // Assert that `getMetadata` resolves the expected metadata.
    expect(await storage.getMetadata(selector)).toEqual({
      key: selector.key,
      type: 'namespace',
      parent: null,
      indexedAt: expect.any(Date),
      createdAt: expect.any(Date),
      modifiedAt: null,
    });
  });

  test('getMetadata(Namespace (missing))', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new MemoryStorage();

    await storage.start({ driver, events });

    const selector = new Selector({
      type: 'namespace',
      id: crypto.randomUUID(),
    });

    // Test --------------------------------------------------------------------

    // Assert that `getMetadata` rejects with a `ResourceNotFoundError`.
    expect(storage.getMetadata(selector)).rejects.toThrow(ResourceNotFoundError);
  });
});
