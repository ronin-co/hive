import { describe, expect, test } from 'bun:test';
import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { BunDriver } from '@hive/bun-driver';
import { Database } from '@hive/sdk/database';
import { ResourceExistsError, ResourceNotFoundError } from '@hive/sdk/errors';
import { Namespace } from '@hive/sdk/namespace';
import { Selector } from '@hive/sdk/selector';
import { SQLITE_FIXTURE } from '@hive/sdk/sqlite';
import { binaryToByteStream, byteStreamToBinary } from '@hive/streams';
import { DiskStorage } from '@/index';

describe('DiskStorage', () => {
  test('create(Database, { contents: ByteStream, metadata: null })', async () => {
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

      // Assert that `create` returns a Database.
      expect(
        await storage.create(selector, { contents: stream, metadata: null }),
      ).toBeInstanceOf(Database);

      // Ensure the contents were taken from the stream.
      expect(await byteStreamToBinary(await storage.getContents(selector))).toEqual(
        SQLITE_FIXTURE,
      );

      // Assert that the expected metadata is returned.
      expect(await storage.getMetadata(selector)).toEqual({
        size: expect.any(Number),
      });
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });

  test('create(Database, { contents: ByteStream, metadata: DatabaseMetadata })', async () => {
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

      // Assert that `create` returns a Database.
      expect(
        await storage.create(selector, {
          contents: stream,
          metadata: {
            createdAt: new Date().toISOString(),
          },
        }),
      ).toBeInstanceOf(Database);

      // Ensure the contents were taken from the stream.
      expect(await byteStreamToBinary(await storage.getContents(selector))).toEqual(
        SQLITE_FIXTURE,
      );

      // Assert that the expected metadata is returned.
      expect(await storage.getMetadata(selector)).toEqual({
        size: expect.any(Number),
        createdAt: expect.any(String),
      });
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });

  test('create(Database, { contents: Uint8Array, metadata: null })', async () => {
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

      // Assert that `create` returns a Database.
      expect(
        await storage.create(selector, {
          contents: SQLITE_FIXTURE,
          metadata: null,
        }),
      ).toBeInstanceOf(Database);

      // Ensure the contents were taken from the Uint8Array.
      expect(await byteStreamToBinary(await storage.getContents(selector))).toEqual(
        SQLITE_FIXTURE,
      );

      // Assert that the expected metadata is returned.
      expect(await storage.getMetadata(selector)).toEqual({
        size: expect.any(Number),
      });
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });

  test('create(Database, { contents: Database, metadata: null })', async () => {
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

      const sourceResource = await storage.create(sourceSelector, {
        contents: SQLITE_FIXTURE,
        metadata: {
          createdAt: new Date().toISOString(),
        },
      });

      await storage.query(sourceSelector, {
        statements: [
          { sql: 'CREATE TABLE samples (sample TEXT);', params: null, method: 'all' },
        ],
        mode: 'DEFERRED',
      });

      // Test --------------------------------------------------------------------

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `create` returns a Database.
      expect(
        await storage.create(selector, {
          contents: sourceSelector,
          metadata: null,
        }),
      ).toBeInstanceOf(Database);

      // Ensure the contents were taken from the source Resource.
      expect(await byteStreamToBinary(await storage.getContents(selector))).toEqual(
        await byteStreamToBinary(await sourceResource.getContents()),
      );

      // Assert that the expected metadata is returned.
      expect(await storage.getMetadata(selector)).toEqual({
        size: expect.any(Number),
        createdAt: expect.any(String),
      });
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });

  test('create(Database, { contents: Database, metadata: DatabaseMetadata })', async () => {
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

      const sourceResource = await storage.create(sourceSelector, {
        contents: SQLITE_FIXTURE,
        metadata: null,
      });

      await storage.query(sourceSelector, {
        statements: [
          { sql: 'CREATE TABLE samples (sample TEXT);', params: null, method: 'all' },
        ],
        mode: 'DEFERRED',
      });

      // Test --------------------------------------------------------------------

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `create` returns a Database.
      expect(
        await storage.create(selector, {
          contents: sourceSelector,
          metadata: {
            createdAt: new Date().toISOString(),
          },
        }),
      ).toBeInstanceOf(Database);

      // Ensure the contents were taken from the source Resource.
      expect(await byteStreamToBinary(await storage.getContents(selector))).toEqual(
        await byteStreamToBinary(await sourceResource.getContents()),
      );

      // Assert that the expected metadata is returned.
      expect(await storage.getMetadata(selector)).toEqual({
        size: expect.any(Number),
        createdAt: expect.any(String),
      });
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });

  test('create(Database, { contents: Database (non-existing), metadata: null })', async () => {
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

      // Ensure that `create` rejects with a `ResourceNotFoundError`.
      expect(
        storage.create(selector, {
          contents: sourceSelector,
          metadata: null,
        }),
      ).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });

  test('create(Database (existing), { contents: ByteStream, metadata: null })', async () => {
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

      await storage.create(selector, {
        contents: SQLITE_FIXTURE,
        metadata: null,
      });

      // Test --------------------------------------------------------------------

      const stream = binaryToByteStream(SQLITE_FIXTURE);

      // Ensure that `create` rejects with a `ResourceExistsError`.
      expect(
        storage.create(selector, {
          contents: stream,
          metadata: null,
        }),
      ).rejects.toThrow(ResourceExistsError);
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });

  test('create(Database (existing), { contents: Uint8Array, metadata: null })', async () => {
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

      await storage.create(selector, {
        contents: SQLITE_FIXTURE,
        metadata: null,
      });

      // Test --------------------------------------------------------------------

      // Ensure that `create` rejects with a `ResourceExistsError`.
      expect(
        storage.create(selector, {
          contents: SQLITE_FIXTURE,
          metadata: null,
        }),
      ).rejects.toThrow(ResourceExistsError);
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });

  test('create(Database (existing), { contents: Database, metadata: null })', async () => {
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

      await storage.create(sourceSelector, {
        contents: SQLITE_FIXTURE,
        metadata: null,
      });

      await storage.query(sourceSelector, {
        statements: [
          { sql: 'CREATE TABLE samples (sample TEXT);', params: null, method: 'all' },
        ],
        mode: 'DEFERRED',
      });

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await storage.create(selector, {
        contents: SQLITE_FIXTURE,
        metadata: null,
      });

      // Test --------------------------------------------------------------------

      // Ensure that `create` rejects with a `ResourceExistsError`.
      expect(
        storage.create(selector, {
          contents: sourceSelector,
          metadata: null,
        }),
      ).rejects.toThrow(ResourceExistsError);
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });

  test('create(Database (non-existing parent), { contents: ByteStream, metadata: null })', async () => {
    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: resolve('.test', crypto.randomUUID()),
    });

    try {
      // Setup -------------------------------------------------------------------
      await storage.start();

      const parent = new Selector({
        type: 'namespace',
        id: 'parent',
      });

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
        parent,
      });

      // Test --------------------------------------------------------------------

      const stream = binaryToByteStream(SQLITE_FIXTURE);

      // Ensure that `create` rejects with a `ResourceNotFoundError`.
      expect(
        storage.create(selector, {
          contents: stream,
          metadata: null,
        }),
      ).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });

  test('create(Database (non-existing parent), { contents: Uint8Array, metadata: null })', async () => {
    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: resolve('.test', crypto.randomUUID()),
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const parent = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
        parent,
      });

      // Test --------------------------------------------------------------------

      // Ensure that `create` rejects with a `ResourceNotFoundError`.
      expect(
        storage.create(selector, {
          contents: SQLITE_FIXTURE,
          metadata: null,
        }),
      ).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });

  test('create(Database (non-existing parent), { contents: Database, metadata: null })', async () => {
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

      await storage.create(sourceSelector, {
        contents: SQLITE_FIXTURE,
        metadata: null,
      });

      await storage.query(sourceSelector, {
        statements: [
          { sql: 'CREATE TABLE samples (sample TEXT);', params: null, method: 'all' },
        ],
        mode: 'DEFERRED',
      });

      const parent = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
        parent,
      });

      // Test --------------------------------------------------------------------

      // Ensure that `create` rejects with a `ResourceNotFoundError`.
      expect(
        storage.create(selector, {
          contents: sourceSelector,
          metadata: null,
        }),
      ).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });

  test('create(Namespace, { metadata: null })', async () => {
    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: resolve('.test', crypto.randomUUID()),
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      // Test --------------------------------------------------------------------

      const selector = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      // Assert that `create` returns a Namespace.
      expect(await storage.create(selector, { metadata: null })).toBeInstanceOf(
        Namespace,
      );

      // Assert that the expected metadata is returned.
      expect(await storage.getMetadata(selector)).toEqual({});
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });

  test('create(Namespace, { metadata: NamespaceMetadata })', async () => {
    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: resolve('.test', crypto.randomUUID()),
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      // Test --------------------------------------------------------------------

      const selector = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      // Assert that `create` returns a Namespace.
      expect(
        await storage.create(selector, {
          metadata: {
            createdAt: new Date().toISOString(),
          },
        }),
      ).toBeInstanceOf(Namespace);

      // Assert that the expected metadata is returned.
      expect(await storage.getMetadata(selector)).toEqual({
        createdAt: expect.any(String),
      });
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });

  test('create(Namespace (existing), { metadata: null })', async () => {
    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: resolve('.test', crypto.randomUUID()),
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const selector = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      await storage.create(selector);

      // Test --------------------------------------------------------------------

      // Assert that `create` rejects with a `ResourceExistsError`.
      expect(storage.create(selector, { metadata: null })).rejects.toThrow(
        ResourceExistsError,
      );
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });

  test('create(Namespace (existing), { metadata: NamespaceMetadata })', async () => {
    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: resolve('.test', crypto.randomUUID()),
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const selector = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      await storage.create(selector);

      // Test --------------------------------------------------------------------

      // Assert that `create` rejects with a `ResourceExistsError`.
      expect(storage.create(selector, { metadata: null })).rejects.toThrow(
        ResourceExistsError,
      );
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });

  test('create(Namespace (non-existing parent), { metadata: null })', async () => {
    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: resolve('.test', crypto.randomUUID()),
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const parent = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      const selector = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
        parent,
      });

      // Test --------------------------------------------------------------------

      // Assert that `create` rejects with a `ResourceNotFoundError`.
      expect(storage.create(selector, { metadata: null })).rejects.toThrow(
        ResourceNotFoundError,
      );
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });

  test('create(Namespace (non-existing parent), { metadata: NamespaceMetadata })', async () => {
    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: resolve('.test', crypto.randomUUID()),
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const parent = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      const selector = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
        parent,
      });

      // Test --------------------------------------------------------------------
      // Assert that `create` rejects with a `ResourceNotFoundError`.
      expect(storage.create(selector, { metadata: null })).rejects.toThrow(
        ResourceNotFoundError,
      );
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });
});
