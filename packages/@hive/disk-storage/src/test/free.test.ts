import { describe, expect, test } from 'bun:test';
import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { BunDriver } from '@hive/bun-driver';
import { EventEmitter, type EventMap } from '@hive/sdk/events';
import { Selector } from '@hive/sdk/selector';
import { DiskStorage } from '@/index';

describe('DiskStorage', () => {
  test('free(Database)', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new DiskStorage({
      dir,
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start({ driver, events });

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await storage.create(selector);

      // Test --------------------------------------------------------------------

      // Ensure that `free` resolves.
      await storage.free(selector);

      // Ensure that the Resource still exists.
      expect(await storage.has(selector)).toBe(true);

      // Ensure that no Connection is open for the Resource.
      // @ts-expect-error - Explicitly accessing a private member.
      expect(storage.cache.has(selector.key)).toBe(false);
    } finally {
      await storage.stop();

      await rm(dir, { recursive: true });
    }
  });

  test('free(Database (missing))', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new DiskStorage({
      dir,
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start({ driver, events });

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Test --------------------------------------------------------------------

      // Ensure that `free` resolves.
      await storage.free(selector);
    } finally {
      await storage.stop();

      await rm(dir, { recursive: true });
    }
  });

  test('free(Namespace)', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new DiskStorage({
      dir,
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start({ driver, events });

      const selector = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      await storage.create(selector);

      // Test --------------------------------------------------------------------

      // Ensure that `free` resolves.
      await storage.free(selector);

      // Ensure that the Resource still exists.
      expect(await storage.has(selector)).toBe(true);
    } finally {
      await storage.stop();

      await rm(dir, { recursive: true });
    }
  });

  test('free(Namespace (missing))', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new DiskStorage({
      dir,
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start({ driver, events });

      const selector = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      // Test --------------------------------------------------------------------

      // Ensure that `free` resolves.
      await storage.free(selector);
    } finally {
      await storage.stop();

      await rm(dir, { recursive: true });
    }
  });
});
