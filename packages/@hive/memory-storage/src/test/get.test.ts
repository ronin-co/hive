import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@hive/bun-driver';
import { ResourceNotFoundError, Selector } from '@hive/sdk';
import { Database } from '@hive/sdk/database';
import { Namespace } from '@hive/sdk/namespace';
import { MemoryStorage } from '@/index';

describe('MemoryStorage', () => {
  test('get(Database)', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await storage.create(selector);

    // Test --------------------------------------------------------------------

    // Assert that `get` resolves.
    const resource = await storage.get(selector);

    // Assert that a Database is resolved.
    expect(resource).toBeInstanceOf(Database);

    // Assert that the key of the resolved Resource matches the expected key.
    expect(resource.key).toEqual(selector.key);
  });

  test('get(Database (non-existing))', async () => {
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

    // Assert that `get` rejects with a `ResourceNotFoundError`.
    expect(storage.get(selector)).rejects.toThrow(ResourceNotFoundError);
  });

  test('get(Namespace)', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    const selector = new Selector({
      type: 'namespace',
      id: crypto.randomUUID(),
    });

    await storage.create(selector);

    // Test --------------------------------------------------------------------

    // Assert that `get` resolves.
    const resource = await storage.get(selector);

    // Assert that a Namespace is resolved.
    expect(resource).toBeInstanceOf(Namespace);

    // Assert that the key of the resolved Resource matches the expected key.
    expect(resource.key).toEqual(selector.key);
  });

  test('get(Namespace (non-existing))', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    const selector = new Selector({
      type: 'namespace',
      id: crypto.randomUUID(),
    });

    // Test --------------------------------------------------------------------

    // Assert that `get` rejects with a `ResourceNotFoundError`.
    expect(storage.get(selector)).rejects.toThrow(ResourceNotFoundError);
  });
});
