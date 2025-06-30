import { describe, expect, test } from 'bun:test';
import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { BunDriver } from '@sqlite-engine/bun-driver';
import {
  Resource,
  ResourceNotFoundError,
  Selector,
  SQLITE_FIXTURE,
} from '@sqlite-engine/sdk';
import { binaryToByteStream, byteStreamToBinary } from '@sqlite-engine/streams';
import { DiskStorage } from '@/index';

describe('DiskStorage', () => {
  test('setContents(Selector, ByteStream)', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await storage.create(selector, SQLITE_FIXTURE);

      await storage.query(selector, {
        statements: ['CREATE TABLE samples (sample TEXT);'],
        transaction: 'DEFERRED',
        raw: false,
      });

      // Test --------------------------------------------------------------------

      // Assert that `setContents()` resolves.
      await storage.setContents(selector, binaryToByteStream(SQLITE_FIXTURE));

      // Assert that the contents were updated.
      expect(byteStreamToBinary(await storage.getContents(selector))).resolves.toEqual(
        SQLITE_FIXTURE,
      );
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('setContents(Selector (non-existing), ByteStream)', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Test --------------------------------------------------------------------

      // Assert that `setContents()` rejects.
      expect(
        storage.setContents(selector, binaryToByteStream(SQLITE_FIXTURE)),
      ).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('setContents(Selector, Uint8Array)', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await storage.create(selector, SQLITE_FIXTURE);

      await storage.query(selector, {
        statements: ['CREATE TABLE samples (sample TEXT);'],
        transaction: 'DEFERRED',
        raw: false,
      });

      // Test --------------------------------------------------------------------

      // Assert that `setContents()` resolves.
      await storage.setContents(selector, SQLITE_FIXTURE);

      // Assert that the contents were updated.
      expect(byteStreamToBinary(await storage.getContents(selector))).resolves.toEqual(
        SQLITE_FIXTURE,
      );
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('setContents(Selector (non-existing), Uint8Array)', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Test --------------------------------------------------------------------

      // Assert that `setContents()` rejects.
      expect(storage.setContents(selector, SQLITE_FIXTURE)).rejects.toThrow(
        ResourceNotFoundError,
      );
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('setContents(Selector, Selector)', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await storage.create(selector, SQLITE_FIXTURE);

      await storage.query(selector, {
        statements: ['CREATE TABLE samples (sample TEXT);'],
        transaction: 'DEFERRED',
        raw: false,
      });

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
        parent: selector,
      });

      await storage.create(source, SQLITE_FIXTURE);

      // Test --------------------------------------------------------------------

      // Assert that `setContents()` resolves.
      await storage.setContents(selector, source);

      // Assert that the contents were updated.
      expect(byteStreamToBinary(await storage.getContents(selector))).resolves.toEqual(
        SQLITE_FIXTURE,
      );
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('setContents(Selector, Selector (non-existing))', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await storage.create(selector, SQLITE_FIXTURE);

      await storage.query(selector, {
        statements: ['CREATE TABLE samples (sample TEXT);'],
        transaction: 'DEFERRED',
        raw: false,
      });

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Test --------------------------------------------------------------------

      // Assert that `setContents()` rejects with a `ResourceNotFoundError`.
      expect(storage.setContents(selector, source)).rejects.toThrow(
        ResourceNotFoundError,
      );
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('setContents(Selector (non-existing), Selector)', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Test --------------------------------------------------------------------

      // Assert that `setContents()` rejects with a `ResourceNotFoundError`.
      expect(storage.setContents(selector, source)).rejects.toThrow(
        ResourceNotFoundError,
      );
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('setContents(Selector, Resource)', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await storage.create(selector, SQLITE_FIXTURE);

      await storage.query(selector, {
        statements: ['CREATE TABLE samples (sample TEXT);'],
        transaction: 'DEFERRED',
        raw: false,
      });

      const sourceSelector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      const source = await storage.create(sourceSelector, SQLITE_FIXTURE);

      // Test --------------------------------------------------------------------

      // Assert that `setContents()` resolves.
      await storage.setContents(selector, source);

      // Assert that the contents were updated.
      expect(byteStreamToBinary(await storage.getContents(selector))).resolves.toEqual(
        SQLITE_FIXTURE,
      );
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('setContents(Selector, Resource (non-existing))', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await storage.create(selector, SQLITE_FIXTURE);

      await storage.query(selector, {
        statements: ['CREATE TABLE samples (sample TEXT);'],
        transaction: 'DEFERRED',
        raw: false,
      });

      const source = new Resource({
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
        storage,
      });

      // Test --------------------------------------------------------------------

      // Assert that `setContents()` rejects with a `ResourceNotFoundError`.
      expect(storage.setContents(selector, source)).rejects.toThrow(
        ResourceNotFoundError,
      );
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('setContents(Selector (non-existing), Resource)', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      const source = new Resource({
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
        storage,
      });

      // Test --------------------------------------------------------------------

      // Assert that `setContents()` rejects with a `ResourceNotFoundError`.
      expect(storage.setContents(selector, source)).rejects.toThrow(
        ResourceNotFoundError,
      );
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('setContents(Resource, ByteStream)', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      const resource = await storage.create(selector, SQLITE_FIXTURE);

      await storage.query(resource, {
        statements: ['CREATE TABLE samples (sample TEXT);'],
        transaction: 'DEFERRED',
        raw: false,
      });

      // Test --------------------------------------------------------------------

      // Assert that `setContents()` resolves.
      await storage.setContents(resource, binaryToByteStream(SQLITE_FIXTURE));

      // Assert that the contents were updated.
      expect(byteStreamToBinary(await storage.getContents(resource))).resolves.toEqual(
        SQLITE_FIXTURE,
      );
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('setContents(Resource (non-existing), ByteStream)', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const resource = new Resource({
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
        storage,
      });

      // Test --------------------------------------------------------------------

      // Assert that `setContents()` rejects with a `ResourceNotFoundError`.
      expect(
        storage.setContents(resource, binaryToByteStream(SQLITE_FIXTURE)),
      ).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('setContents(Resource, Uint8Array)', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      const resource = await storage.create(selector, SQLITE_FIXTURE);

      await storage.query(resource, {
        statements: ['CREATE TABLE samples (sample TEXT);'],
        transaction: 'DEFERRED',
        raw: false,
      });

      // Test --------------------------------------------------------------------

      // Assert that `setContents()` resolves.
      await storage.setContents(resource, SQLITE_FIXTURE);

      // Assert that the contents were updated.
      expect(byteStreamToBinary(await storage.getContents(resource))).resolves.toEqual(
        SQLITE_FIXTURE,
      );
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('setContents(Resource (non-existing), Uint8Array)', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const resource = new Resource({
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
        storage,
      });

      // Test --------------------------------------------------------------------

      // Assert that `setContents()` rejects with a `ResourceNotFoundError`.
      expect(storage.setContents(resource, SQLITE_FIXTURE)).rejects.toThrow(
        ResourceNotFoundError,
      );
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('setContents(Resource, Selector)', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      const resource = await storage.create(selector, SQLITE_FIXTURE);

      await storage.query(resource, {
        statements: ['CREATE TABLE samples (sample TEXT);'],
        transaction: 'DEFERRED',
        raw: false,
      });

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await storage.create(source, SQLITE_FIXTURE);

      // Test --------------------------------------------------------------------

      // Assert that `setContents()` resolves.
      await storage.setContents(resource, source);

      // Assert that the contents were updated.
      expect(byteStreamToBinary(await storage.getContents(resource))).resolves.toEqual(
        SQLITE_FIXTURE,
      );
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('setContents(Resource, Selector (non-existing))', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      const resource = await storage.create(selector, SQLITE_FIXTURE);

      await storage.query(resource, {
        statements: ['CREATE TABLE samples (sample TEXT);'],
        transaction: 'DEFERRED',
        raw: false,
      });

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Test --------------------------------------------------------------------

      // Assert that `setContents()` rejects with a `ResourceNotFoundError`.
      expect(storage.setContents(resource, source)).rejects.toThrow(
        ResourceNotFoundError,
      );
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('setContents(Resource (non-existing), Selector)', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      const resource = await storage.create(selector, SQLITE_FIXTURE);

      await storage.query(resource, {
        statements: ['CREATE TABLE samples (sample TEXT);'],
        transaction: 'DEFERRED',
        raw: false,
      });

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Test --------------------------------------------------------------------

      // Assert that `setContents()` rejects with a `ResourceNotFoundError`.
      expect(storage.setContents(resource, source)).rejects.toThrow(
        ResourceNotFoundError,
      );
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('setContents(Resource, Resource)', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      const resource = await storage.create(selector, SQLITE_FIXTURE);

      await storage.query(resource, {
        statements: ['CREATE TABLE samples (sample TEXT);'],
        transaction: 'DEFERRED',
        raw: false,
      });

      const source = await storage.create(
        new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
        SQLITE_FIXTURE,
      );

      // Test --------------------------------------------------------------------

      // Assert that `setContents()` resolves.
      await storage.setContents(resource, source);

      // Assert that the contents were updated.
      expect(byteStreamToBinary(await storage.getContents(resource))).resolves.toEqual(
        SQLITE_FIXTURE,
      );
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('setContents(Resource, Resource (non-existing))', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      const resource = await storage.create(selector, SQLITE_FIXTURE);

      await storage.query(resource, {
        statements: ['CREATE TABLE samples (sample TEXT);'],
        transaction: 'DEFERRED',
        raw: false,
      });

      const source = new Resource({
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
        storage,
      });

      // Test --------------------------------------------------------------------

      // Assert that `setContents()` rejects with a `ResourceNotFoundError`.
      expect(storage.setContents(resource, source)).rejects.toThrow(
        ResourceNotFoundError,
      );
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('setContents(Resource (non-existing), Resource)', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const resource = new Resource({
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
        storage,
      });

      const source = new Resource({
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
        storage,
      });

      // Test --------------------------------------------------------------------

      // Assert that `setContents()` rejects with a `ResourceNotFoundError`.
      expect(storage.setContents(resource, source)).rejects.toThrow(
        ResourceNotFoundError,
      );
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });
});
