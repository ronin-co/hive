import { describe, expect, test } from 'bun:test';
import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { BunDriver } from '@hive/bun-driver';
import { Database } from '@hive/sdk/database';
import { ResourceExistsError, ResourceNotFoundError } from '@hive/sdk/errors';
import { EventEmitter, type EventMap } from '@hive/sdk/events';
import { Namespace } from '@hive/sdk/namespace';
import { Selector } from '@hive/sdk/selector';
import { COMPCATED_SQLITE_FIXTURE, SQLITE_FIXTURE } from '@hive/sdk/sqlite';
import { binaryToByteStream, byteStreamToBinary } from '@hive/streams';
import { DiskStorage } from '@/index';

describe('DiskStorage', () => {
  test('create(Database, { contents: ByteStream })', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new DiskStorage({
      dir,
    });

    try {
      // Setup -----------------------------------------------------------------

      await storage.start({ driver, events });

      // Test ------------------------------------------------------------------

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `create` resolves.
      const { resource, metadata } = await storage.create(selector, {
        contents: binaryToByteStream(SQLITE_FIXTURE),
      });

      // Assert that the expected resource is returned.
      expect(resource).toBeInstanceOf(Database);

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

      // Assert that the expected contents are returned.
      // Note: getContents() performs vacuum which compacts the database and may
      // modify internal SQLite metadata.
      const result = await byteStreamToBinary(
        (await storage.getContents(selector)).contents,
      );

      // Should be compacted to 4096 bytes.
      expect(result.length).toEqual(4096);

      // SQLite header should match (first 16 bytes contain format info).
      expect(result.slice(0, 16)).toEqual(COMPCATED_SQLITE_FIXTURE.slice(0, 16));
    } finally {
      await storage.stop();
      await rm(dir, { recursive: true });
    }
  });

  test('create(Database, { contents: Uint8Array })', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new DiskStorage({
      dir,
    });

    try {
      // Setup -----------------------------------------------------------------

      await storage.start({ driver, events });

      // Test ------------------------------------------------------------------

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `create` resolves.
      const { resource, metadata } = await storage.create(selector, {
        contents: SQLITE_FIXTURE,
      });

      // Assert that the expected resource is returned.
      expect(resource).toBeInstanceOf(Database);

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

      // Assert that the expected contents are returned.
      // Note: getContents() performs vacuum which compacts the database and may
      // modify internal SQLite metadata.
      const result = await byteStreamToBinary(
        (await storage.getContents(selector)).contents,
      );

      // Should be compacted to 4096 bytes.
      expect(result.length).toEqual(4096);

      // SQLite header should match (first 16 bytes contain format info).
      expect(result.slice(0, 16)).toEqual(COMPCATED_SQLITE_FIXTURE.slice(0, 16));
    } finally {
      await storage.stop();
      await rm(dir, { recursive: true });
    }
  });

  test('create(Database, { contents: Database (open) })', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new DiskStorage({
      dir,
    });

    try {
      // Setup -----------------------------------------------------------------

      await storage.start({ driver, events });

      // Create source ---------------------------------------------------------
      const source = new Selector({ type: 'database', id: crypto.randomUUID() });

      await storage.create(source, { contents: binaryToByteStream(SQLITE_FIXTURE) });

      // Test ------------------------------------------------------------------

      const selector = new Selector({ type: 'database', id: crypto.randomUUID() });

      // Assert that `create` resolves.
      const { resource, metadata } = await storage.create(selector, { contents: source });

      // Assert that the expected resource is returned.
      expect(resource).toBeInstanceOf(Database);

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

      // Assert that the expected contents are returned.
      // Note: getContents() performs vacuum which compacts the database and may
      // modify internal SQLite metadata.
      const targetContents = await byteStreamToBinary(
        (await storage.getContents(selector)).contents,
      );

      const sourceContents = await byteStreamToBinary(
        (await storage.getContents(source)).contents,
      );

      // Both should be compacted to 4096 bytes.
      expect(targetContents.length).toEqual(4096);
      expect(sourceContents.length).toEqual(4096);

      // SQLite headers should match (first 16 bytes contain format info).
      expect(targetContents.slice(0, 16)).toEqual(sourceContents.slice(0, 16));
    } finally {
      await storage.stop();
      await rm(dir, { recursive: true });
    }
  });

  test('create(Database, { contents: Database })', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new DiskStorage({
      dir,
    });

    try {
      // Setup -----------------------------------------------------------------

      await storage.start({ driver, events });

      // Create source ---------------------------------------------------------
      const source = new Selector({ type: 'database', id: crypto.randomUUID() });

      await storage.create(source, { contents: binaryToByteStream(SQLITE_FIXTURE) });

      // Free the Resource so it becomes cold.
      await storage.free(source);

      // Test ------------------------------------------------------------------

      const selector = new Selector({ type: 'database', id: crypto.randomUUID() });

      // Assert that `create` resolves.
      const { resource, metadata } = await storage.create(selector, { contents: source });

      // Assert that the expected resource is returned.
      expect(resource).toBeInstanceOf(Database);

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

      // Assert that the expected contents are returned.
      // Note: getContents() performs vacuum which compacts the database and may
      // modify internal SQLite metadata.
      const result = await byteStreamToBinary(
        (await storage.getContents(selector)).contents,
      );

      // Should be compacted to 4096 bytes.
      expect(result.length).toEqual(4096);

      // SQLite header should match (first 16 bytes contain format info).
      expect(result.slice(0, 16)).toEqual(COMPCATED_SQLITE_FIXTURE.slice(0, 16));
    } finally {
      await storage.stop();
      await rm(dir, { recursive: true });
    }
  });

  test('create(Database, { contents: Database (missing) })', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new DiskStorage({
      dir,
    });

    try {
      // Setup -----------------------------------------------------------------

      await storage.start({ driver, events });

      const source = new Selector({ type: 'database', id: crypto.randomUUID() });

      const selector = new Selector({ type: 'database', id: crypto.randomUUID() });

      // Assert that `create` rejects with a `ResourceNotFoundError`.
      expect(storage.create(selector, { contents: source })).rejects.toThrow(
        ResourceNotFoundError,
      );
    } finally {
      await storage.stop();
      await rm(dir, { recursive: true });
    }
  });

  test('create(Database (exists), { contents: ByteStream })', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new DiskStorage({
      dir,
    });

    try {
      // Setup -----------------------------------------------------------------

      await storage.start({ driver, events });

      const selector = new Selector({ type: 'database', id: crypto.randomUUID() });

      await storage.create(selector, { contents: SQLITE_FIXTURE });

      // Assert that `create` rejects with a `ResourceExistsError`.
      expect(
        storage.create(selector, { contents: binaryToByteStream(SQLITE_FIXTURE) }),
      ).rejects.toThrow(ResourceExistsError);
    } finally {
      await storage.stop();
      await rm(dir, { recursive: true });
    }
  });

  test('create(Database (exists), { contents: Uint8Array })', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new DiskStorage({
      dir,
    });

    try {
      // Setup -----------------------------------------------------------------

      await storage.start({ driver, events });

      const selector = new Selector({ type: 'database', id: crypto.randomUUID() });

      await storage.create(selector, { contents: SQLITE_FIXTURE });

      // Assert that `create` rejects with a `ResourceExistsError`.
      expect(storage.create(selector, { contents: SQLITE_FIXTURE })).rejects.toThrow(
        ResourceExistsError,
      );
    } finally {
      await storage.stop();
      await rm(dir, { recursive: true });
    }
  });

  test('create(Database (exists), { contents: Database (open) })', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new DiskStorage({
      dir,
    });

    try {
      // Setup -----------------------------------------------------------------

      await storage.start({ driver, events });

      const source = new Selector({ type: 'database', id: crypto.randomUUID() });
      await storage.create(source, { contents: SQLITE_FIXTURE });

      const selector = new Selector({ type: 'database', id: crypto.randomUUID() });
      await storage.create(selector, { contents: SQLITE_FIXTURE });

      // Assert that `create` rejects with a `ResourceExistsError`.
      expect(storage.create(selector, { contents: source })).rejects.toThrow(
        ResourceExistsError,
      );
    } finally {
      await storage.stop();
      await rm(dir, { recursive: true });
    }
  });

  test('create(Database (exists), { contents: Database })', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new DiskStorage({
      dir,
    });

    try {
      // Setup -----------------------------------------------------------------

      await storage.start({ driver, events });

      const source = new Selector({ type: 'database', id: crypto.randomUUID() });
      await storage.create(source, { contents: SQLITE_FIXTURE });
      await storage.free(source);

      const selector = new Selector({ type: 'database', id: crypto.randomUUID() });
      await storage.create(selector, { contents: SQLITE_FIXTURE });

      // Assert that `create` rejects with a `ResourceExistsError`.
      expect(storage.create(selector, { contents: source })).rejects.toThrow(
        ResourceExistsError,
      );
    } finally {
      await storage.stop();
      await rm(dir, { recursive: true });
    }
  });

  test('create(Database (exists), { contents: Database (missing) })', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new DiskStorage({
      dir,
    });

    try {
      await storage.start({ driver, events });

      const source = new Selector({ type: 'database', id: crypto.randomUUID() });
      const selector = new Selector({ type: 'database', id: crypto.randomUUID() });

      await storage.create(selector, { contents: binaryToByteStream(SQLITE_FIXTURE) });

      // Assert that `create` rejects with a `ResourceExistsError` (target exists).
      expect(storage.create(selector, { contents: source })).rejects.toThrow(
        ResourceExistsError,
      );
    } finally {
      await storage.stop();
      await rm(dir, { recursive: true });
    }
  });

  test('create(Database (missing parent), { contents: ByteStream })', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new DiskStorage({
      dir,
    });

    try {
      await storage.start({ driver, events });

      const parent = new Selector({ type: 'namespace', id: crypto.randomUUID() });
      const selector = new Selector({
        parent,
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `create` rejects with a `ResourceNotFoundError`.
      expect(
        storage.create(selector, { contents: binaryToByteStream(SQLITE_FIXTURE) }),
      ).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await storage.stop();
      await rm(dir, { recursive: true });
    }
  });

  test('create(Database (missing parent), { contents: Uint8Array })', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new DiskStorage({
      dir,
    });

    try {
      await storage.start({ driver, events });

      const parent = new Selector({ type: 'namespace', id: crypto.randomUUID() });
      const selector = new Selector({
        parent,
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `create` rejects with a `ResourceNotFoundError`.
      expect(storage.create(selector, { contents: SQLITE_FIXTURE })).rejects.toThrow(
        ResourceNotFoundError,
      );
    } finally {
      await storage.stop();
      await rm(dir, { recursive: true });
    }
  });

  test('create(Database (missing parent), { contents: Database (open) })', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new DiskStorage({
      dir,
    });

    try {
      await storage.start({ driver, events });

      const source = new Selector({ type: 'database', id: crypto.randomUUID() });

      await storage.create(source, { contents: binaryToByteStream(SQLITE_FIXTURE) });

      const parent = new Selector({ type: 'namespace', id: crypto.randomUUID() });

      const selector = new Selector({
        parent,
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `create` rejects with a `ResourceNotFoundError`.
      expect(storage.create(selector, { contents: source })).rejects.toThrow(
        ResourceNotFoundError,
      );
    } finally {
      await storage.stop();

      await rm(dir, { recursive: true });
    }
  });

  test('create(Database (missing parent), { contents: Database })', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new DiskStorage({
      dir,
    });

    try {
      // Setup -----------------------------------------------------------------

      await storage.start({ driver, events });

      const source = new Selector({ type: 'database', id: crypto.randomUUID() });

      await storage.create(source, { contents: binaryToByteStream(SQLITE_FIXTURE) });

      await storage.free(source);

      const parent = new Selector({ type: 'namespace', id: crypto.randomUUID() });

      const selector = new Selector({
        parent,
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `create` rejects with a `ResourceNotFoundError`.
      expect(storage.create(selector, { contents: source })).rejects.toThrow(
        ResourceNotFoundError,
      );
    } finally {
      await storage.stop();
      await rm(dir, { recursive: true });
    }
  });

  test('create(Database (missing parent), { contents: Database (missing) })', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new DiskStorage({
      dir,
    });

    try {
      // Setup -----------------------------------------------------------------

      await storage.start({ driver, events });

      const parent = new Selector({ type: 'namespace', id: crypto.randomUUID() });

      const selector = new Selector({
        parent,
        type: 'database',
        id: crypto.randomUUID(),
      });

      const source = new Selector({ type: 'database', id: crypto.randomUUID() });

      // Assert that `create` rejects with a `ResourceNotFoundError`.
      expect(storage.create(selector, { contents: source })).rejects.toThrow(
        ResourceNotFoundError,
      );
    } finally {
      await storage.stop();
      await rm(dir, { recursive: true });
    }
  });

  test('create(Namespace)', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new DiskStorage({
      dir,
    });

    try {
      // Setup -----------------------------------------------------------------

      await storage.start({ driver, events });

      const selector = new Selector({ type: 'namespace', id: crypto.randomUUID() });

      // Assert that `create` resolves.
      const { resource, metadata } = await storage.create(selector);

      // Assert that `create` returns a Namespace.
      expect(resource).toBeInstanceOf(Namespace);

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
      await rm(dir, { recursive: true });
    }
  });

  test('create(Namespace (exists))', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new DiskStorage({
      dir,
    });

    try {
      await storage.start({ driver, events });

      const selector = new Selector({ type: 'namespace', id: crypto.randomUUID() });

      await storage.create(selector);

      // Assert that `create` rejects with a `ResourceExistsError`.
      expect(storage.create(selector)).rejects.toThrow(ResourceExistsError);
    } finally {
      await storage.stop();

      await rm(dir, { recursive: true });
    }
  });

  test('create(Namespace (missing parent))', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new DiskStorage({
      dir,
    });

    try {
      // Setup -----------------------------------------------------------------

      await storage.start({ driver, events });

      const parent = new Selector({ type: 'namespace', id: crypto.randomUUID() });
      const selector = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
        parent,
      });

      // Assert that `create` rejects with a `ResourceNotFoundError`.
      expect(storage.create(selector)).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await storage.stop();

      await rm(dir, { recursive: true });
    }
  });
});
