import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@hive/bun-driver';
import { EventEmitter, type EventMap } from '@hive/sdk/events';
import { MemoryStorage } from '@/index';

describe('MemoryStorage', () => {
  test('start()', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new MemoryStorage();

    // Test --------------------------------------------------------------------

    // Assert that `start` resolves.
    expect(await storage.start({ driver, events })).toBe(storage);
  });

  test('start() (already started)', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new MemoryStorage();

    await storage.start({ driver, events });

    // Test --------------------------------------------------------------------

    // Assert that `start` resolves.
    expect(await storage.start({ driver, events })).toBe(storage);
  });
});
