import { describe, expect, test } from 'bun:test';
import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { BunDriver } from '@hive/bun-driver';
import { EventEmitter, type EventMap } from '@hive/sdk/events';
import { DiskStorage } from '@/index';

describe('DiskStorage', () => {
  test('stop()', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new DiskStorage({
      dir,
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start({ driver, events });

      // Test --------------------------------------------------------------------

      // Assert that `stop` resolves.
      expect(await storage.stop()).toBe(storage);
    } finally {
      await storage.stop();

      await rm(dir, { recursive: true });
    }
  });

  test('stop() (already stopped)', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new DiskStorage({
      dir,
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start({ driver, events });

      // Stop the Storage.
      await storage.stop();

      // Test --------------------------------------------------------------------

      // Assert that `stop` resolves.
      expect(await storage.stop()).toBe(storage);
    } finally {
      await storage.stop();

      await rm(dir, { recursive: true });
    }
  });
});
