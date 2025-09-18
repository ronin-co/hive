import { describe, expect, test } from 'bun:test';
import { mkdir, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { BunDriver } from '@hive/bun-driver';
import { EventEmitter, type EventMap } from '@hive/sdk/events';
import { DiskStorage } from '@/index';

describe('DiskStorage', () => {
  test('start()', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new DiskStorage({
      dir,
    });

    try {
      // Setup -------------------------------------------------------------------

      // Test --------------------------------------------------------------------

      // Assert that `start` resolves.
      expect(await storage.start({ driver, events })).toBe(storage);
    } finally {
      await rm(dir, { recursive: true });
    }
  });

  test('start() (already started)', async () => {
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

      // Assert that `start` resolves.
      expect(await storage.start({ driver, events })).toBe(storage);
    } finally {
      await storage.stop();

      await rm(dir, { recursive: true });
    }
  });

  test('start() (existing directory)', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new DiskStorage({
      dir,
    });

    await mkdir(dir, { recursive: true });

    try {
      // Test --------------------------------------------------------------------

      // Assert that `start` resolves.
      expect(await storage.start({ driver, events })).toBe(storage);
    } finally {
      await storage.stop();

      await rm(dir, { recursive: true });
    }
  });
});
