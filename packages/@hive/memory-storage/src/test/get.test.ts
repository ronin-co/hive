import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@hive/bun-driver';
import { Database } from '@hive/sdk/database';
import { ResourceNotFoundError } from '@hive/sdk/errors';
import { EventEmitter, type EventMap } from '@hive/sdk/events';
import { Namespace } from '@hive/sdk/namespace';
import { Selector } from '@hive/sdk/selector';
import { MemoryStorage } from '@/index';

describe('MemoryStorage', () => {
  test('get(Database)', async () => {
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

    // Assert that `get` resolves.
    const { resource, metadata } = await storage.get(selector);

    // Assert that `resource` is a `Database`.
    expect(resource).toBeInstanceOf(Database);

    // Assert that the correct Resource was resolved.
    expect(resource.key).toEqual(selector.key);

    // Assert that the expected metadata is returned.
    expect(metadata).toEqual({
      key: selector.key,
      type: 'database',
      parent: null,
      size: expect.any(Number),
      indexedAt: expect.any(Date),
      createdAt: expect.any(Date),
      modifiedAt: null,
    });
  });

  test('get(Database (missing))', async () => {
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

    // Assert that `get` rejects with a `ResourceNotFoundError`.
    expect(storage.get(selector)).rejects.toThrow(ResourceNotFoundError);
  });

  test('get(Namespace)', async () => {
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

    // Assert that `get` resolves.
    const { resource, metadata } = await storage.get(selector);

    // Assert that `resource` is a `Namespace`.
    expect(resource).toBeInstanceOf(Namespace);

    // Assert that the correct Resource was resolved.
    expect(resource.key).toEqual(selector.key);

    // Assert that the expected metadata is returned.
    expect(metadata).toEqual({
      key: selector.key,
      type: 'namespace',
      parent: null,
      indexedAt: expect.any(Date),
      createdAt: expect.any(Date),
      modifiedAt: null,
    });
  });

  test('get(Namespace (missing))', async () => {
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

    // Assert that `get` rejects with a `ResourceNotFoundError`.
    expect(storage.get(selector)).rejects.toThrow(ResourceNotFoundError);
  });
});
