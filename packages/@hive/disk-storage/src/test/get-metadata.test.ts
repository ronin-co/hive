import { describe, expect, test } from 'bun:test';
import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { BunDriver } from '@hive/bun-driver';
import { ResourceNotFoundError } from '@hive/sdk/errors';
import { EventEmitter, type EventMap } from '@hive/sdk/events';
import { Selector } from '@hive/sdk/selector';
import { DiskStorage } from '@/index';

describe('DiskStorage', () => {
  test('getMetadata(Database)', async () => {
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

      // Assert that `getMetadata` resolves the expected metadata.
      expect(await storage.getMetadata(selector)).toEqual({
        key: selector.key,
        type: selector.type,
        parent: null,
        size: expect.any(Number),
        indexedAt: expect.any(Date),
        createdAt: expect.any(Date),
        modifiedAt: null,
      });

      // Modify the Database.
      await storage.query(selector, {
        statements: [
          { sql: 'CREATE TABLE samples (sample TEXT);', params: null, method: 'all' },
        ],
        mode: 'DEFERRED',
      });

      // Assert that the expected metadata is returned.
      expect(await storage.getMetadata(selector)).toEqual({
        key: selector.key,
        type: selector.type,
        parent: null,
        size: expect.any(Number),
        indexedAt: expect.any(Date),
        createdAt: expect.any(Date),
        modifiedAt: expect.any(Date),
      });
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });

  test('getMetadata(Database (missing))', async () => {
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

      // Assert that `getMetadata` rejects with a `ResourceNotFoundError`.
      expect(storage.getMetadata(selector)).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await storage.stop();

      await rm(dir, { recursive: true });
    }
  });

  test('getMetadata(Namespace)', async () => {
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

      // Assert that `getMetadata` resolves the expected metadata.
      expect(await storage.getMetadata(selector)).toEqual({
        key: selector.key,
        type: selector.type,
        parent: null,
        indexedAt: expect.any(Date),
        createdAt: expect.any(Date),
        modifiedAt: null,
      });
    } finally {
      await storage.stop();

      await rm(dir, { recursive: true });
    }
  });

  test('getMetadata(Namespace (missing))', async () => {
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

      // Assert that `getMetadata` rejects with a `ResourceNotFoundError`.
      expect(storage.getMetadata(selector)).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await storage.stop();

      await rm(dir, { recursive: true });
    }
  });
});
