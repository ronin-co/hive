import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@hive/bun-driver';
import { ResourceNotFoundError } from '@hive/sdk/errors';
import { Selector } from '@hive/sdk/selector';
import { MemoryStorage } from '@/index';

describe('MemoryStorage', () => {
  test('delete(Database)', async () => {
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

    // Assert that `delete` resolves.
    await storage.delete(selector);
  });

  test('delete(Database (non-existing))', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    // Test --------------------------------------------------------------------

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    // Ensure that `delete` rejects with a `ResourceNotFoundError`.
    expect(storage.delete(selector)).rejects.toThrow(ResourceNotFoundError);
  });

  test('delete(Namespace)', async () => {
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

    // Assert that `delete` resolves.
    await storage.delete(selector);
  });

  test('delete(Namespace (non-existing))', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    // Test --------------------------------------------------------------------

    const selector = new Selector({
      type: 'namespace',
      id: crypto.randomUUID(),
    });

    // Ensure that `delete` rejects with a `ResourceNotFoundError`.
    expect(storage.delete(selector)).rejects.toThrow(ResourceNotFoundError);
  });
});
