import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@hive/bun-driver';
import { ResourceNotFoundError } from '@hive/sdk/errors';
import { EventEmitter, type EventMap } from '@hive/sdk/events';
import { Selector } from '@hive/sdk/selector';
import { MemoryStorage } from '@/index';

describe('MemoryStorage', () => {
  test('delete(Database)', async () => {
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

    // Assert that `delete` resolves.
    await storage.delete(selector);
  });

  test('delete(Database (missing))', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new MemoryStorage();

    await storage.start({ driver, events });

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

    // Assert that `delete` resolves.
    await storage.delete(selector);
  });

  test('delete(Namespace (missing))', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new MemoryStorage();

    await storage.start({ driver, events });

    // Test --------------------------------------------------------------------

    const selector = new Selector({
      type: 'namespace',
      id: crypto.randomUUID(),
    });

    // Ensure that `delete` rejects with a `ResourceNotFoundError`.
    expect(storage.delete(selector)).rejects.toThrow(ResourceNotFoundError);
  });
});
