import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@hive/bun-driver';
import { Database } from '@hive/sdk/database';
import { ResourceExistsError, ResourceNotFoundError } from '@hive/sdk/errors';
import { EventEmitter, type EventMap } from '@hive/sdk/events';
import { Namespace } from '@hive/sdk/namespace';
import { Selector } from '@hive/sdk/selector';
import { SQLITE_FIXTURE } from '@hive/sdk/sqlite';
import { binaryToByteStream, byteStreamToBinary } from '@hive/streams';
import { MemoryStorage } from '@/index';

describe('MemoryStorage', () => {
  test('create(Database, { contents: ByteStream })', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new MemoryStorage();

    await storage.start({ driver, events });

    // Test --------------------------------------------------------------------

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    const stream = binaryToByteStream(SQLITE_FIXTURE);

    // Assert that `create` resolves.
    const { resource, metadata } = await storage.create(selector, { contents: stream });

    // Assert that the expected resource is returned.
    expect(resource).toBeInstanceOf(Database);

    // Assert that the expected metadata is returned.
    expect(metadata).toEqual({
      key: selector.key,
      type: 'database',
      parent: null,
      size: expect.any(Number),
      indexedAt: expect.any(Date),
      createdAt: expect.any(Date),
      modifiedAt: null,
    });

    // Ensure the expected contents are returned.
    expect(
      await byteStreamToBinary((await storage.getContents(selector)).contents),
    ).toEqual(SQLITE_FIXTURE);
  });

  test('create(Database, { contents: Uint8Array })', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new MemoryStorage();

    await storage.start({ driver, events });

    // Test --------------------------------------------------------------------

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    // Assert that `create` returns a Database.
    const { resource, metadata } = await storage.create(selector, {
      contents: SQLITE_FIXTURE,
    });

    // Assert that the expected resource is returned.
    expect(resource).toBeInstanceOf(Database);

    // Assert that the expected metadata is returned.
    expect(metadata).toEqual({
      key: selector.key,
      type: 'database',
      parent: null,
      size: expect.any(Number),
      indexedAt: expect.any(Date),
      createdAt: expect.any(Date),
      modifiedAt: null,
    });

    // Assert that the expected contents are returned.
    expect(
      await byteStreamToBinary((await storage.getContents(selector)).contents),
    ).toEqual(SQLITE_FIXTURE);
  });

  test('create(Database, { contents: Database })', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new MemoryStorage();

    await storage.start({ driver, events });

    const source = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await storage.create(source);

    await storage.query(source, {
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
    const { resource, metadata } = await storage.create(selector, {
      contents: source,
    });

    // Assert that the expected resource is returned.
    expect(resource).toBeInstanceOf(Database);

    // Assert that the expected metadata is returned.
    expect(metadata).toEqual({
      key: selector.key,
      type: 'database',
      parent: null,
      size: expect.any(Number),
      indexedAt: expect.any(Date),
      createdAt: expect.any(Date),
      modifiedAt: null,
    });

    // Ensure the contents were taken from the source Resource.
    expect(
      await byteStreamToBinary((await storage.getContents(selector)).contents),
    ).toEqual(await byteStreamToBinary((await storage.getContents(source)).contents));
  });

  test('create(Database, { contents: Database (missing) })', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new MemoryStorage();

    await storage.start({ driver, events });

    const source = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    // Test --------------------------------------------------------------------

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    // Assert that `create` rejects with a `ResourceNotFoundError`.
    expect(
      storage.create(selector, {
        contents: source,
      }),
    ).rejects.toThrow(ResourceNotFoundError);
  });

  test('create(Database (existing), { contents: ByteStream })', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new MemoryStorage();

    await storage.start({ driver, events });

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await storage.create(selector, {
      contents: SQLITE_FIXTURE,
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

  test('create(Database (existing), { contents: Uint8Array })', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new MemoryStorage();

    await storage.start({ driver, events });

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
        contents: SQLITE_FIXTURE,
      }),
    ).rejects.toThrow(ResourceExistsError);
  });

  test('create(Database (existing), { contents: Database })', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new MemoryStorage();

    await storage.start({ driver, events });

    const sourceSelector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await storage.create(sourceSelector, {
      contents: SQLITE_FIXTURE,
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
    });

    // Test --------------------------------------------------------------------

    // Ensure that `create` rejects with a `ResourceExistsError`.
    expect(
      storage.create(selector, {
        contents: sourceSelector,
      }),
    ).rejects.toThrow(ResourceExistsError);
  });

  test('create(Database (existing), { contents: Database (missing) })', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new MemoryStorage();

    await storage.start({ driver, events });

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await storage.create(selector, {
      contents: SQLITE_FIXTURE,
    });

    // Test --------------------------------------------------------------------

    const missingSourceSelector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    // Ensure that `create` rejects with a `ResourceExistsError` (target exists).
    expect(
      storage.create(selector, {
        contents: missingSourceSelector,
      }),
    ).rejects.toThrow(ResourceExistsError);
  });

  test('create(Database (missing parent), { contents: ByteStream })', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new MemoryStorage();

    await storage.start({ driver, events });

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

    const stream = binaryToByteStream(SQLITE_FIXTURE);

    // Ensure that `create` rejects with a `ResourceNotFoundError`.
    expect(
      storage.create(selector, {
        contents: stream,
      }),
    ).rejects.toThrow(ResourceNotFoundError);
  });

  test('create(Database (missing parent), { contents: Uint8Array })', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new MemoryStorage();

    await storage.start({ driver, events });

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
      }),
    ).rejects.toThrow(ResourceNotFoundError);
  });

  test('create(Database (missing parent), { contents: Database })', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new MemoryStorage();

    await storage.start({ driver, events });

    const sourceSelector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await storage.create(sourceSelector, {
      contents: SQLITE_FIXTURE,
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
      }),
    ).rejects.toThrow(ResourceNotFoundError);
  });

  test('create(Database (missing parent), { contents: Database (missing) })', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new MemoryStorage();

    await storage.start({ driver, events });

    const parent = new Selector({
      type: 'namespace',
      id: crypto.randomUUID(),
    });

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
      parent,
    });

    const missingSourceSelector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    // Test --------------------------------------------------------------------

    // Ensure that `create` rejects with a `ResourceNotFoundError` (parent missing).
    expect(
      storage.create(selector, {
        contents: missingSourceSelector,
      }),
    ).rejects.toThrow(ResourceNotFoundError);
  });

  test('create(Namespace)', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new MemoryStorage();

    await storage.start({ driver, events });

    // Test --------------------------------------------------------------------

    const selector = new Selector({
      type: 'namespace',
      id: crypto.randomUUID(),
    });

    // Assert that `create` resolves.
    const { resource, metadata } = await storage.create(selector);

    // Assert that the expected resource is returned.
    expect(resource).toBeInstanceOf(Namespace);

    // Assert that the expected metadata is returned.
    expect(metadata).toEqual({
      key: selector.key,
      type: 'namespace',
      parent: null,
      indexedAt: expect.any(Date),
      createdAt: expect.any(Date),
      modifiedAt: null,
    });
  });

  test('create(Namespace (existing))', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new MemoryStorage();

    await storage.start({ driver, events });

    const selector = new Selector({
      type: 'namespace',
      id: crypto.randomUUID(),
    });

    await storage.create(selector);

    // Test --------------------------------------------------------------------

    // Assert that `create` rejects with a `ResourceExistsError`.
    expect(storage.create(selector)).rejects.toThrow(ResourceExistsError);
  });

  test('create(Namespace (missing parent))', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new MemoryStorage();

    await storage.start({ driver, events });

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
    expect(storage.create(selector)).rejects.toThrow(ResourceNotFoundError);
  });
});
