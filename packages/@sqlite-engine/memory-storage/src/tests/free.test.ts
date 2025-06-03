import { describe, expect, test } from 'bun:test';
import { MemoryStorage } from '@/index';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { Resource, SQLITE_FIXTURE, Selector } from '@sqlite-engine/sdk';

describe('MemoryStorage', () => {
  test('free(Selector)', async () => {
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

    // Ensure that `storage.free(selector)` resolves.
    await storage.free(selector);

    // Ensure that the Resource still exists.
    expect(storage.has(selector)).resolves.toBe(true);
  });

  test('free(Selector (non-existing))', async () => {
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

    // Ensure that `storage.free(selector)` resolves.
    await storage.free(selector);
  });

  test('free(Resource)', async () => {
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

    // Ensure that `storage.free(resource)` resolves.
    await storage.free(resource);

    // Ensure that the Resource still exists.
    expect(storage.has(resource)).resolves.toBe(true);
  });

  test('free(Resource (non-existing))', async () => {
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

    // Ensure that `storage.free(resource)` resolves.
    await storage.free(resource);
  });
});
