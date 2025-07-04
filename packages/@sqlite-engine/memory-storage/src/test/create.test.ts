import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@sqlite-engine/bun-driver';
import {
  Database,
  Namespace,
  ResourceExistsError,
  ResourceNotFoundError,
  Selector,
  SQLITE_FIXTURE,
} from '@sqlite-engine/sdk';
import { binaryToByteStream, byteStreamToBinary } from '@sqlite-engine/streams';
import { MemoryStorage } from '@/index';

describe('MemoryStorage', () => {
  test('create(Database, { contents: ByteStream, metadata: null })', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    // Test --------------------------------------------------------------------

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    const stream = binaryToByteStream(SQLITE_FIXTURE);

    // Assert that `create` returns a Database.
    expect(
      storage.create(selector, {
        contents: stream,
        metadata: null,
      }),
    ).resolves.toBeInstanceOf(Database);

    // Ensure the contents were taken from the stream.
    expect(byteStreamToBinary(await storage.getContents(selector))).resolves.toEqual(
      SQLITE_FIXTURE,
    );

    // Assert that the expected metadata is returned.
    expect(await storage.getMetadata(selector)).toEqual({
      size: expect.any(Number),
    });
  });

  test('create(Database, { contents: ByteStream, metadata: DatabaseMetadata })', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    // Test --------------------------------------------------------------------

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    const stream = binaryToByteStream(SQLITE_FIXTURE);

    // Assert that `create` returns a Database.
    expect(
      storage.create(selector, {
        contents: stream,
        metadata: {
          createdAt: new Date().toISOString(),
        },
      }),
    ).resolves.toBeInstanceOf(Database);

    // Ensure the contents were taken from the stream.
    expect(byteStreamToBinary(await storage.getContents(selector))).resolves.toEqual(
      SQLITE_FIXTURE,
    );

    // Assert that the expected metadata is returned.
    expect(await storage.getMetadata(selector)).toEqual({
      size: expect.any(Number),
      createdAt: expect.any(String),
    });
  });

  test('create(Database, { contents: Uint8Array, metadata: null })', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    // Test --------------------------------------------------------------------

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    // Assert that `create` returns a Database.
    expect(
      storage.create(selector, {
        contents: SQLITE_FIXTURE,
        metadata: null,
      }),
    ).resolves.toBeInstanceOf(Database);

    // Assert that the expected metadata is returned.
    expect(await storage.getMetadata(selector)).toEqual({
      size: expect.any(Number),
    });
  });

  test('create(Database, { contents: Uint8Array, metadata: DatabaseMetadata })', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    // Test --------------------------------------------------------------------

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    // Assert that `create` returns a Database.
    expect(
      storage.create(selector, {
        contents: SQLITE_FIXTURE,
        metadata: {
          createdAt: new Date().toISOString(),
        },
      }),
    ).resolves.toBeInstanceOf(Database);

    // Ensure the contents were taken from the Uint8Array.
    expect(byteStreamToBinary(await storage.getContents(selector))).resolves.toEqual(
      SQLITE_FIXTURE,
    );

    // Assert that the expected metadata is returned.
    expect(await storage.getMetadata(selector)).toEqual({
      size: expect.any(Number),
      createdAt: expect.any(String),
    });
  });

  test('create(Database, { contents: Database, metadata: null })', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    const sourceSelector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    const sourceResource = await storage.create(sourceSelector, {
      metadata: {
        createdAt: new Date().toISOString(),
      },
    });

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

    // Assert that `create` returns a Database.
    expect(
      storage.create(selector, {
        contents: sourceSelector,
        metadata: null,
      }),
    ).resolves.toBeInstanceOf(Database);

    // Ensure the contents were taken from the source Resource.
    expect(await byteStreamToBinary(await storage.getContents(selector))).toEqual(
      await byteStreamToBinary(await sourceResource.getContents()),
    );

    // Assert that the expected metadata is returned.
    expect(await storage.getMetadata(selector)).toEqual({
      size: expect.any(Number),
      createdAt: expect.any(String),
    });
  });

  test('create(Database, { contents: Database, metadata: DatabaseMetadata })', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    const sourceSelector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    const sourceResource = await storage.create(sourceSelector);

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

    // Assert that `create` returns a Database.
    expect(
      storage.create(selector, {
        contents: sourceSelector,
        metadata: {
          createdAt: new Date().toISOString(),
        },
      }),
    ).resolves.toBeInstanceOf(Database);

    // Ensure the contents were taken from the source Resource.
    expect(await byteStreamToBinary(await storage.getContents(selector))).toEqual(
      await byteStreamToBinary(await sourceResource.getContents()),
    );

    // Assert that the expected metadata is returned.
    expect(await storage.getMetadata(selector)).toEqual({
      size: expect.any(Number),
      createdAt: expect.any(String),
    });
  });

  test('create(Database, { contents: Database (non-existing), metadata: null })', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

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
  });

  test('create(Database (existing), { contents: ByteStream, metadata: null })', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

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
      }),
    ).rejects.toThrow(ResourceExistsError);
  });

  test('create(Database (existing), { contents: Uint8Array, metadata: null })', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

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
      }),
    ).rejects.toThrow(ResourceExistsError);
  });

  test('create(Database (existing), { contents: Database, metadata: null })', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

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
      statements: ['CREATE TABLE samples (sample TEXT);'],
      transaction: 'DEFERRED',
      raw: false,
    });

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await storage.create(selector, {
      contents: SQLITE_FIXTURE,
    });

    // Test --------------------------------------------------------------------

    // Ensure that `create` rejects with a `ResourceExistsError`.
    expect(
      storage.create(selector, {
        contents: sourceSelector,
      }),
    ).rejects.toThrow(ResourceExistsError);
  });

  test('create(Database (non-existing parent), { contents: ByteStream, metadata: null })', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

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

    // Ensure that `create` rejects with a `ResourceNotFoundError`.
    expect(
      storage.create(selector, {
        contents: stream,
        metadata: null,
      }),
    ).rejects.toThrow(ResourceNotFoundError);
  });

  test('create(Database (non-existing parent), { contents: Uint8Array, metadata: null })', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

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

    // Ensure that `create` rejects with a `ResourceNotFoundError`.
    expect(
      storage.create(selector, {
        contents: SQLITE_FIXTURE,
        metadata: null,
      }),
    ).rejects.toThrow(ResourceNotFoundError);
  });

  test('create(Database (non-existing parent), { contents: Database, metadata: null })', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    const sourceSelector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await storage.create(sourceSelector, {
      contents: SQLITE_FIXTURE,
    });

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

    // Ensure that `create` rejects with a `ResourceNotFoundError`.
    expect(
      storage.create(selector, {
        contents: sourceSelector,
        metadata: null,
      }),
    ).rejects.toThrow(ResourceNotFoundError);
  });

  test('create(Namespace, { metadata: null })', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    // Test --------------------------------------------------------------------

    const selector = new Selector({
      type: 'namespace',
      id: crypto.randomUUID(),
    });

    // Assert that `create` returns a Namespace.
    expect(
      storage.create(selector, {
        metadata: null,
      }),
    ).resolves.toBeInstanceOf(Namespace);

    // Assert that the expected metadata is returned.
    expect(await storage.getMetadata(selector)).toEqual({});
  });

  test('create(Namespace, { metadata: NamespaceMetadata })', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    // Test --------------------------------------------------------------------

    const selector = new Selector({
      type: 'namespace',
      id: crypto.randomUUID(),
    });

    // Assert that `create` returns a Namespace.
    expect(
      storage.create(selector, {
        metadata: {
          createdAt: new Date().toISOString(),
        },
      }),
    ).resolves.toBeInstanceOf(Namespace);

    // Assert that the expected metadata is returned.
    expect(await storage.getMetadata(selector)).toEqual({
      createdAt: expect.any(String),
    });
  });

  test('create(Namespace (existing), { metadata: null })', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    const selector = new Selector({
      type: 'namespace',
      id: crypto.randomUUID(),
    });

    await storage.create(selector, {
      metadata: null,
    });

    // Test --------------------------------------------------------------------

    // Ensure that `create` rejects with a `ResourceExistsError`.
    expect(storage.create(selector, { metadata: null })).rejects.toThrow(
      ResourceExistsError,
    );
  });

  test('create(Namespace (existing), { metadata: NamespaceMetadata })', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    const selector = new Selector({
      type: 'namespace',
      id: crypto.randomUUID(),
    });

    await storage.create(selector, {
      metadata: {
        createdAt: new Date().toISOString(),
      },
    });

    // Test --------------------------------------------------------------------

    // Ensure that `create` rejects with a `ResourceExistsError`.
    expect(storage.create(selector, { metadata: null })).rejects.toThrow(
      ResourceExistsError,
    );
  });

  test('create(Namespace (non-existing parent), { metadata: null })', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    // Test --------------------------------------------------------------------

    const parent = new Selector({
      type: 'namespace',
      id: crypto.randomUUID(),
    });

    const selector = new Selector({
      type: 'namespace',
      id: crypto.randomUUID(),
      parent,
    });

    // Ensure that `create` rejects with a `ResourceNotFoundError`.
    expect(
      storage.create(selector, {
        metadata: null,
      }),
    ).rejects.toThrow(ResourceNotFoundError);
  });

  test('create(Namespace (non-existing parent), { metadata: NamespaceMetadata })', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    // Test --------------------------------------------------------------------

    const parent = new Selector({
      type: 'namespace',
      id: crypto.randomUUID(),
    });

    const selector = new Selector({
      type: 'namespace',
      id: crypto.randomUUID(),
      parent,
    });

    // Ensure that `create` rejects with a `ResourceNotFoundError`.
    expect(
      storage.create(selector, {
        metadata: {
          createdAt: new Date().toISOString(),
        },
      }),
    ).rejects.toThrow(ResourceNotFoundError);
  });
});
