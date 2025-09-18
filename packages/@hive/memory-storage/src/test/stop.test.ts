import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@hive/bun-driver';
import { EventEmitter, type EventMap } from '@hive/sdk/events';
import { MemoryStorage } from '@/index';

describe('MemoryStorage', () => {
  test('stop()', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new MemoryStorage();

    await storage.start({ driver, events });

    // Test --------------------------------------------------------------------

    // Assert that `stop` resolves.
    expect(await storage.stop()).toBe(storage);
  });

  test('stop() (already stopped)', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new MemoryStorage();

    await storage.start({ driver, events });

    await storage.stop();

    // Test --------------------------------------------------------------------

    // Assert that `stop` resolves.
    expect(await storage.stop()).toBe(storage);
  });
});
