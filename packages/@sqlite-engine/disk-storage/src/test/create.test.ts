import { describe, expect, test } from 'bun:test';
import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { BunDriver } from '@sqlite-engine/bun-driver';
import {
  Resource,
  ResourceExistsError,
  ResourceNotFoundError,
  Selector,
  SQLITE_FIXTURE,
} from '@sqlite-engine/sdk';
import { binaryToByteStream, byteStreamToBinary } from '@sqlite-engine/streams';
import { DiskStorage } from '@/index';

describe('DiskStorage', () => {
  test('create(Selector, ByteStream)', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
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

      expect(storage.create(selector, stream)).resolves.toBeInstanceOf(Resource);

      // Ensure the contents were taken from the stream.
      expect(byteStreamToBinary(await storage.getContents(selector))).resolves.toEqual(
        SQLITE_FIXTURE,
      );
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('create(Selector (existing), ByteStream)', async () => {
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

      // Test --------------------------------------------------------------------

      const stream = binaryToByteStream(SQLITE_FIXTURE);

      // Ensure that `.create` rejects with a `ResourceExistsError`.
      expect(storage.create(selector, stream)).rejects.toThrow(ResourceExistsError);
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('create(Selector (non-existing parent), ByteStream)', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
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

      await rm(tmpDir, { recursive: true });
    }
  });

  test('create(Selector, Uint8Array)', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      // Test --------------------------------------------------------------------

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      expect(storage.create(selector, SQLITE_FIXTURE)).resolves.toBeInstanceOf(Resource);
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('create(Selector (existing), Uint8Array)', async () => {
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

      // Test --------------------------------------------------------------------

      // Ensure that `.create` rejects with a `ResourceExistsError`.
      expect(storage.create(selector, SQLITE_FIXTURE)).rejects.toThrow(
        ResourceExistsError,
      );
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('create(Selector (non-existing parent), Uint8Array)', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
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

      await rm(tmpDir, { recursive: true });
    }
  });

  test('create(Selector, Selector)', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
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

      expect(storage.create(selector, sourceSelector)).resolves.toBeInstanceOf(Resource);

      // Ensure the contents were taken from the source Resource.
      expect(await byteStreamToBinary(await storage.getContents(selector))).toEqual(
        await byteStreamToBinary(await sourceResource.getContents()),
      );
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('create(Selector, Selector (non-existing))', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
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

      await rm(tmpDir, { recursive: true });
    }
  });

  test('create(Selector (existing), Selector)', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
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

      await rm(tmpDir, { recursive: true });
    }
  });

  test('create(Selector (non-existing parent), Selector)', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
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

      await rm(tmpDir, { recursive: true });
    }
  });

  test('create(Selector, Resource)', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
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

      expect(storage.create(selector, sourceResource)).resolves.toBeInstanceOf(Resource);

      // Ensure the contents were taken from the source Resource.
      expect(await byteStreamToBinary(await storage.getContents(selector))).toEqual(
        await byteStreamToBinary(await sourceResource.getContents()),
      );
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('create(Selector, Resource (non-existing))', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const sourceSelector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      const sourceResource = new Resource({
        selector: sourceSelector,
        storage,
      });

      // Test --------------------------------------------------------------------

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Ensure that `.create` rejects with a `ResourceNotFoundError`.
      expect(storage.create(selector, sourceResource)).rejects.toThrow(
        ResourceNotFoundError,
      );
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('create(Selector (existing), Resource)', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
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

      await storage.create(selector, SQLITE_FIXTURE);

      // Ensure that `.create` rejects with a `ResourceExistsError`.
      expect(storage.create(selector, sourceResource)).rejects.toThrow(
        ResourceExistsError,
      );
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('create(Selector (non-existing parent), Resource)', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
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
      expect(storage.create(selector, sourceResource)).rejects.toThrow(
        ResourceNotFoundError,
      );
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('create(Resource, ByteStream)', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      // Test --------------------------------------------------------------------

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      const resource = new Resource({
        selector,
        storage,
      });

      const stream = binaryToByteStream(SQLITE_FIXTURE);

      expect(storage.create(resource, stream)).resolves.toBeInstanceOf(Resource);

      // Ensure the contents were taken from the stream.
      expect(byteStreamToBinary(await storage.getContents(selector))).resolves.toEqual(
        SQLITE_FIXTURE,
      );
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('create(Resource (existing), ByteStream)', async () => {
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

      const resource = new Resource({
        selector,
        storage,
      });

      await storage.create(selector, SQLITE_FIXTURE);

      // Test --------------------------------------------------------------------

      const stream = binaryToByteStream(SQLITE_FIXTURE);

      // Ensure that `.create` rejects with a `ResourceExistsError`.
      expect(storage.create(resource, stream)).rejects.toThrow(ResourceExistsError);
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('create(Resource (non-existing parent), ByteStream)', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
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

      const resource = new Resource({
        selector,
        storage,
      });

      // Test --------------------------------------------------------------------

      const stream = binaryToByteStream(SQLITE_FIXTURE);

      // Ensure that `.create` rejects with a `ResourceNotFoundError`.
      expect(storage.create(resource, stream)).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('create(Resource, Uint8Array)', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      // Test --------------------------------------------------------------------

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      const resource = new Resource({
        selector,
        storage,
      });

      expect(storage.create(resource, SQLITE_FIXTURE)).resolves.toBeInstanceOf(Resource);
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('create(Resource (existing), Uint8Array)', async () => {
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

      const resource = new Resource({
        selector,
        storage,
      });

      await storage.create(selector, SQLITE_FIXTURE);

      // Test --------------------------------------------------------------------

      // Ensure that `.create` rejects with a `ResourceExistsError`.
      expect(storage.create(resource, SQLITE_FIXTURE)).rejects.toThrow(
        ResourceExistsError,
      );
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('create(Resource (non-existing parent), Uint8Array)', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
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

      const resource = new Resource({
        selector,
        storage,
      });

      // Test --------------------------------------------------------------------

      // Ensure that `.create` rejects with a `ResourceNotFoundError`.
      expect(storage.create(resource, SQLITE_FIXTURE)).rejects.toThrow(
        ResourceNotFoundError,
      );
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('create(Resource, Selector)', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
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

      const resource = new Resource({
        selector,
        storage,
      });

      expect(storage.create(resource, sourceSelector)).resolves.toBeInstanceOf(Resource);

      // Ensure the contents were taken from the source Resource.
      expect(await byteStreamToBinary(await storage.getContents(selector))).toEqual(
        await byteStreamToBinary(await sourceResource.getContents()),
      );
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('create(Resource, Selector (non-existing))', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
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

      const resource = new Resource({
        selector,
        storage,
      });

      // Ensure that `.create` rejects with a `ResourceNotFoundError`.
      expect(storage.create(resource, sourceSelector)).rejects.toThrow(
        ResourceNotFoundError,
      );
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('create(Resource (existing), Selector)', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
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

      const resource = new Resource({
        selector,
        storage,
      });

      await storage.create(selector, SQLITE_FIXTURE);

      // Test --------------------------------------------------------------------

      // Ensure that `.create` rejects with a `ResourceExistsError`.
      expect(storage.create(resource, sourceSelector)).rejects.toThrow(
        ResourceExistsError,
      );
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('create(Resource (non-existing parent), Selector)', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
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

      const resource = new Resource({
        selector,
        storage,
      });

      // Test --------------------------------------------------------------------

      // Ensure that `.create` rejects with a `ResourceNotFoundError`.
      expect(storage.create(resource, sourceSelector)).rejects.toThrow(
        ResourceNotFoundError,
      );
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('create(Resource, Resource)', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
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

      const resource = new Resource({
        selector,
        storage,
      });

      expect(storage.create(resource, sourceResource)).resolves.toBeInstanceOf(Resource);

      // Ensure the contents were taken from the source Resource.
      expect(await byteStreamToBinary(await storage.getContents(selector))).toEqual(
        await byteStreamToBinary(await sourceResource.getContents()),
      );
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('create(Resource, Resource (non-existing))', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const sourceSelector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      const sourceResource = new Resource({
        selector: sourceSelector,
        storage,
      });

      // Test --------------------------------------------------------------------

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      const resource = new Resource({
        selector,
        storage,
      });

      // Ensure that `.create` rejects with a `ResourceNotFoundError`.
      expect(storage.create(resource, sourceResource)).rejects.toThrow(
        ResourceNotFoundError,
      );
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('create(Resource (existing), Resource)', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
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

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      const resource = new Resource({
        selector,
        storage,
      });

      await storage.create(selector, SQLITE_FIXTURE);

      // Test --------------------------------------------------------------------

      // Ensure that `.create` rejects with a `ResourceExistsError`.
      expect(storage.create(resource, sourceResource)).rejects.toThrow(
        ResourceExistsError,
      );
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('create(Resource (non-existing parent), Resource)', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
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

      const parent = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
        parent,
      });

      const resource = new Resource({
        selector,
        storage,
      });

      // Test --------------------------------------------------------------------

      // Ensure that `.create` rejects with a `ResourceNotFoundError`.
      expect(storage.create(resource, sourceResource)).rejects.toThrow(
        ResourceNotFoundError,
      );
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });
});
