import { describe, expect, test } from 'bun:test';
import { MemoryStorage } from '@/index';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { Resource, ResourceNotFoundError, Selector } from '@sqlite-engine/sdk';
import { SQLITE_FIXTURE } from '@sqlite-engine/sdk';

describe('MemoryStorage', () => {
  test('get(Selector)', async () => {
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

    // Assert that `storage.get(selector)` resolves.
    const resource = await storage.get(selector);

    // Assert that the expected Resource is returned.
    expect(resource).toBeInstanceOf(Resource);

    // Assert that the Resource matches the expected Selector.
    expect(resource.selector.key).toEqual(selector.key);
  });

  test('get(Selector (non-existing))', async () => {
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

    // Assert that `storage.get(selector)` throws a `ResourceNotFoundError`.
    expect(storage.get(selector)).rejects.toThrow(ResourceNotFoundError);
  });

  test('get(Resource)', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    const resource = new Resource({
      selector,
      storage,
    });

    await storage.create(selector, SQLITE_FIXTURE);

    // Test --------------------------------------------------------------------

    // Assert that `storage.get(resource)` resolves.
    const retrieved = await storage.get(resource);

    // Assert that the expected Resource is returned.
    expect(retrieved).toBeInstanceOf(Resource);

    // Assert that the Resource matches the expected Selector.
    expect(retrieved.selector.key).toEqual(selector.key);
  });

  test('get(Resource (non-existing))', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    const resource = new Resource({
      selector,
      storage,
    });

    // Test --------------------------------------------------------------------

    // Assert that `storage.get(resource)` throws a `ResourceNotFoundError`.
    expect(storage.get(resource)).rejects.toThrow(ResourceNotFoundError);
  });
});
