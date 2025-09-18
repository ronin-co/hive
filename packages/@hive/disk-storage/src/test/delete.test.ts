import { describe, expect, test } from 'bun:test';
import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { BunDriver } from '@hive/bun-driver';
import { ResourceNotFoundError } from '@hive/sdk/errors';
import { EventEmitter, type EventMap } from '@hive/sdk/events';
import { Selector } from '@hive/sdk/selector';
import { DiskStorage } from '@/index';

describe('DiskStorage', () => {
  test('delete(Database)', async () => {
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

      // Ensure that `delete` resolves.
      await storage.delete(selector);
    } finally {
      await storage.stop();

      await rm(dir, { recursive: true });
    }
  });

  test('delete(Database (missing))', async () => {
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

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `delete` throws a `ResourceNotFoundError`.
      expect(storage.delete(selector)).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await storage.stop();

      await rm(dir, { recursive: true });
    }
  });

  test('delete(Namespace)', async () => {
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

      // Ensure that `delete` resolves.
      await storage.delete(selector);
    } finally {
      await storage.stop();

      await rm(dir, { recursive: true });
    }
  });

  test('delete(Namespace (missing))', async () => {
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

      const selector = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      // Assert that `delete` throws a `ResourceNotFoundError`.
      expect(storage.delete(selector)).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await storage.stop();

      await rm(dir, { recursive: true });
    }
  });
});
