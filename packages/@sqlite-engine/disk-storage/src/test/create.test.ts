import { describe, expect, test } from 'bun:test';
import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { DiskStorage } from '@/index';
import { BunDriver } from '@sqlite-engine/bun-driver';
import {
  Database,
  ResourceExistsError,
  ResourceNotFoundError,
  SQLITE_FIXTURE,
  Selector,
} from '@sqlite-engine/sdk';
import { binaryToByteStream, byteStreamToBinary } from '@sqlite-engine/streams';

describe('DiskStorage', () => {
  test('create(Selector, ByteStream)', async () => {
    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: resolve('.test', crypto.randomUUID()),
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      // Test --------------------------------------------------------------------

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      const stream = binaryToByteStream(SQLITE_FIXTURE);

      expect(storage.create(selector, stream)).resolves.toBeInstanceOf(Database);

      // Ensure the contents were taken from the stream.
      expect(byteStreamToBinary(await storage.getContents(selector))).resolves.toEqual(
        SQLITE_FIXTURE,
      );
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });

  test('create(Selector, Uint8Array)', async () => {
    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: resolve('.test', crypto.randomUUID()),
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      // Test --------------------------------------------------------------------

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      expect(storage.create(selector, SQLITE_FIXTURE)).resolves.toBeInstanceOf(Database);
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });

  test('create(Selector, Selector)', async () => {
    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: resolve('.test', crypto.randomUUID()),
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const sourceSelector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      const sourceResource = await storage.create(sourceSelector, SQLITE_FIXTURE);

      await storage.query(sourceSelector, {
        statements: ['CREATE TABLE samples (sample TEXT);'],
        transaction: 'DEFERRED',
        raw: false,
      });

      // Test --------------------------------------------------------------------

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      expect(storage.create(selector, sourceSelector)).resolves.toBeInstanceOf(Database);

      // Ensure the contents were taken from the source Resource.
      expect(await byteStreamToBinary(await storage.getContents(selector))).toEqual(
        await byteStreamToBinary(await sourceResource.getContents()),
      );
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });

  test('create(Selector, Selector (non-existing))', async () => {
    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: resolve('.test', crypto.randomUUID()),
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const sourceSelector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Test --------------------------------------------------------------------

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Ensure that `.create` rejects with a `ResourceNotFoundError`.
      expect(storage.create(selector, sourceSelector)).rejects.toThrow(
        ResourceNotFoundError,
      );
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });

  test('create(Selector (existing), ByteStream)', async () => {
    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: resolve('.test', crypto.randomUUID()),
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await storage.create(selector, SQLITE_FIXTURE);

      // Test --------------------------------------------------------------------

      const stream = binaryToByteStream(SQLITE_FIXTURE);

      // Ensure that `.create` rejects with a `ResourceExistsError`.
      expect(storage.create(selector, stream)).rejects.toThrow(ResourceExistsError);
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });

  test('create(Selector (existing), Uint8Array)', async () => {
    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: resolve('.test', crypto.randomUUID()),
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await storage.create(selector, SQLITE_FIXTURE);

      // Test --------------------------------------------------------------------

      // Ensure that `.create` rejects with a `ResourceExistsError`.
      expect(storage.create(selector, SQLITE_FIXTURE)).rejects.toThrow(
        ResourceExistsError,
      );
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });

  test('create(Selector (existing), Selector)', async () => {
    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: resolve('.test', crypto.randomUUID()),
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const sourceSelector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await storage.create(sourceSelector, SQLITE_FIXTURE);

      await storage.query(sourceSelector, {
        statements: ['CREATE TABLE samples (sample TEXT);'],
        transaction: 'DEFERRED',
        raw: false,
      });

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await storage.create(selector, SQLITE_FIXTURE);

      // Test --------------------------------------------------------------------

      // Ensure that `.create` rejects with a `ResourceExistsError`.
      expect(storage.create(selector, sourceSelector)).rejects.toThrow(
        ResourceExistsError,
      );
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });

  test('create(Selector (non-existing parent), ByteStream)', async () => {
    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: resolve('.test', crypto.randomUUID()),
    });

    try {
      // Setup -------------------------------------------------------------------
      await storage.start();

      const parent = new Selector({
        type: 'database',
        id: 'parent',
      });

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
        parent,
      });

      // Test --------------------------------------------------------------------

      const stream = binaryToByteStream(SQLITE_FIXTURE);

      // Ensure that `.create` rejects with a `ResourceNotFoundError`.
      expect(storage.create(selector, stream)).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });

  test('create(Selector (non-existing parent), Uint8Array)', async () => {
    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: resolve('.test', crypto.randomUUID()),
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const parent = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
        parent,
      });

      // Test --------------------------------------------------------------------

      // Ensure that `.create` rejects with a `ResourceNotFoundError`.
      expect(storage.create(selector, SQLITE_FIXTURE)).rejects.toThrow(
        ResourceNotFoundError,
      );
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });

  test('create(Selector (non-existing parent), Selector)', async () => {
    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: resolve('.test', crypto.randomUUID()),
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const sourceSelector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await storage.create(sourceSelector, SQLITE_FIXTURE);

      await storage.query(sourceSelector, {
        statements: ['CREATE TABLE samples (sample TEXT);'],
        transaction: 'DEFERRED',
        raw: false,
      });

      const parent = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
        parent,
      });

      // Test --------------------------------------------------------------------

      // Ensure that `.create` rejects with a `ResourceNotFoundError`.
      expect(storage.create(selector, sourceSelector)).rejects.toThrow(
        ResourceNotFoundError,
      );
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });
});
