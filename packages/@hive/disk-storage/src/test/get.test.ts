import { describe, expect, test } from 'bun:test';
import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { BunDriver } from '@hive/bun-driver';
import { Database } from '@hive/sdk/database';
import { ResourceNotFoundError } from '@hive/sdk/errors';
import { EventEmitter, type EventMap } from '@hive/sdk/events';
import { Namespace } from '@hive/sdk/namespace';
import { Selector } from '@hive/sdk/selector';
import { DiskStorage } from '@/index';

describe('DiskStorage', () => {
  test('get(Database)', async () => {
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

      const { resource, metadata } = await storage.get(selector);

      // Assert that the returned Resource is a `Database`.
      expect(resource).toBeInstanceOf(Database);

      // Assert that the key of the Database matches the key of the Selector.
      expect(resource.key).toEqual(selector.key);

      // Assert that the expected metadata is returned.
      expect(metadata).toEqual({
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

      const { resource: newResource, metadata: newMetadata } =
        await storage.get(selector);

      // Assert that the key of the Database matches the key of the Selector.
      expect(newResource.key).toEqual(selector.key);

      // Assert that the expected metadata is returned.
      expect(newMetadata).toEqual({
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

      await rm(dir, { recursive: true });
    }
  });

  test('get(Database (missing))', async () => {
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

      // Assert that `get` rejects with a `ResourceNotFoundError`.
      expect(storage.get(selector)).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await storage.stop();

      await rm(dir, { recursive: true });
    }
  });

  test('get(Namespace)', async () => {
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

      const { resource, metadata } = await storage.get(selector);

      // Assert that the returned Resource is a `Namespace`.
      expect(resource).toBeInstanceOf(Namespace);

      // Assert that the key of the Namespace matches the key of the Selector.
      expect(resource.key).toEqual(selector.key);

      // Assert that the expected metadata is returned.
      expect(metadata).toEqual({
        key: selector.key,
        type: selector.type,
        parent: null,
        indexedAt: expect.any(Date),
        createdAt: expect.any(Date),
        modifiedAt: null,
      });
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });

  test('get(Namespace (missing))', async () => {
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

      // Assert that `get` rejects with a `ResourceNotFoundError`.
      expect(storage.get(selector)).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await storage.stop();

      await rm(dir, { recursive: true });
    }
  });
});
