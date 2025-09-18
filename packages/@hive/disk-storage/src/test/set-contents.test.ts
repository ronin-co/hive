import { describe, expect, test } from 'bun:test';
import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { BunDriver } from '@hive/bun-driver';
import { ResourceNotFoundError } from '@hive/sdk/errors';
import { EventEmitter, type EventMap } from '@hive/sdk/events';
import { Selector } from '@hive/sdk/selector';
import { COMPCATED_SQLITE_FIXTURE, SQLITE_FIXTURE } from '@hive/sdk/sqlite';
import { binaryToByteStream, byteStreamToBinary } from '@hive/streams';
import { DiskStorage } from '@/index';

describe('DiskStorage', () => {
  test('setContents(Database, ByteStream)', async () => {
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

      await storage.query(selector, {
        statements: [
          { sql: 'CREATE TABLE samples (sample TEXT);', params: null, method: 'all' },
        ],
        mode: 'DEFERRED',
      });

      // Test --------------------------------------------------------------------

      // Assert that `setContents` resolves.
      await storage.setContents(selector, binaryToByteStream(SQLITE_FIXTURE));

      // Assert that the contents were updated.
      // Note: getContents() performs vacuum which compacts the database and may
      // modify internal SQLite metadata.
      const result = await storage
        .getContents(selector)
        .then(({ contents }) => contents)
        .then(byteStreamToBinary);

      // Should be compacted to 4096 bytes.
      expect(result.length).toEqual(4096);

      // SQLite header should match (first 16 bytes contain format info).
      expect(result.slice(0, 16)).toEqual(COMPCATED_SQLITE_FIXTURE.slice(0, 16));
    } finally {
      await storage.stop();

      await rm(dir, { recursive: true });
    }
  });

  test('setContents(Database, Uint8Array)', async () => {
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

      await storage.query(selector, {
        statements: [
          { sql: 'CREATE TABLE samples (sample TEXT);', params: null, method: 'all' },
        ],
        mode: 'DEFERRED',
      });

      // Test --------------------------------------------------------------------

      // Assert that `setContents` resolves.
      await storage.setContents(selector, SQLITE_FIXTURE);

      // Assert that the contents were updated.
      // Note: getContents() performs vacuum which compacts the database and may
      // modify internal SQLite metadata.
      const result = await storage
        .getContents(selector)
        .then(({ contents }) => contents)
        .then(byteStreamToBinary);

      // Should be compacted to 4096 bytes.
      expect(result.length).toEqual(4096);

      // SQLite header should match (first 16 bytes contain format info).
      expect(result.slice(0, 16)).toEqual(COMPCATED_SQLITE_FIXTURE.slice(0, 16));
    } finally {
      await storage.stop();

      await rm(dir, { recursive: true });
    }
  });

  test('setContents(Database, Database)', async () => {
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

      await storage.query(selector, {
        statements: [
          { sql: 'CREATE TABLE samples (sample TEXT);', params: null, method: 'all' },
        ],
        mode: 'DEFERRED',
      });

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await storage.create(source);

      // Test --------------------------------------------------------------------

      // Assert that `setContents` resolves.
      await storage.setContents(selector, source);

      // Assert that the contents were updated.
      // Note: getContents() performs vacuum which compacts the database and may
      // modify internal SQLite metadata.
      const result = await storage
        .getContents(selector)
        .then(({ contents }) => contents)
        .then(byteStreamToBinary);

      // Should be compacted to 4096 bytes.
      expect(result.length).toEqual(4096);

      // SQLite header should match (first 16 bytes contain format info).
      expect(result.slice(0, 16)).toEqual(COMPCATED_SQLITE_FIXTURE.slice(0, 16));
    } finally {
      await storage.stop();

      await rm(dir, { recursive: true });
    }
  });

  test('setContents(Database, Database (missing))', async () => {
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

      await storage.query(selector, {
        statements: [
          { sql: 'CREATE TABLE samples (sample TEXT);', params: null, method: 'all' },
        ],
        mode: 'DEFERRED',
      });

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Test --------------------------------------------------------------------

      // Assert that `setContents` rejects with a `ResourceNotFoundError`.
      expect(storage.setContents(selector, source)).rejects.toThrow(
        ResourceNotFoundError,
      );
    } finally {
      await storage.stop();

      await rm(dir, { recursive: true });
    }
  });

  test('setContents(Database (missing), ByteStream)', async () => {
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

      // Assert that `setContents` rejects.
      expect(
        storage.setContents(selector, binaryToByteStream(SQLITE_FIXTURE)),
      ).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await storage.stop();

      await rm(dir, { recursive: true });
    }
  });

  test('setContents(Database (missing), Uint8Array)', async () => {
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

      // Assert that `setContents` rejects.
      expect(storage.setContents(selector, SQLITE_FIXTURE)).rejects.toThrow(
        ResourceNotFoundError,
      );
    } finally {
      await storage.stop();

      await rm(dir, { recursive: true });
    }
  });

  test('setContents(Database (missing), Database)', async () => {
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

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await storage.create(source);

      // Test --------------------------------------------------------------------

      // Assert that `setContents` rejects with a `ResourceNotFoundError`.
      expect(storage.setContents(selector, source)).rejects.toThrow(
        ResourceNotFoundError,
      );
    } finally {
      await storage.stop();

      await rm(dir, { recursive: true });
    }
  });

  test('setContents(Database (missing), Database (missing))', async () => {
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

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Test --------------------------------------------------------------------

      // Assert that `setContents` rejects with a `ResourceNotFoundError`.
      expect(storage.setContents(selector, source)).rejects.toThrow(
        ResourceNotFoundError,
      );
    } finally {
      await storage.stop();

      await rm(dir, { recursive: true });
    }
  });
});
