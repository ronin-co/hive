import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@hive/bun-driver';
import { ResourceNotFoundError } from '@hive/sdk/errors';
import { EventEmitter, type EventMap } from '@hive/sdk/events';
import { Selector } from '@hive/sdk/selector';
import { SQLITE_FIXTURE } from '@hive/sdk/sqlite';
import { binaryToByteStream, byteStreamToBinary } from '@hive/streams';
import { MemoryStorage } from '@/index';

describe('MemoryStorage', () => {
  test('setContents(Database, ByteStream)', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new MemoryStorage();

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
    expect(
      await storage
        .getContents(selector)
        .then(({ contents }) => contents)
        .then(byteStreamToBinary),
    ).toEqual(SQLITE_FIXTURE);
  });

  test('setContents(Database, Uint8Array)', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new MemoryStorage();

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
    expect(
      await storage
        .getContents(selector)
        .then(({ contents }) => contents)
        .then(byteStreamToBinary),
    ).toEqual(SQLITE_FIXTURE);
  });

  test('setContents(Database, Database)', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new MemoryStorage();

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
    expect(
      await storage
        .getContents(selector)
        .then(({ contents }) => contents)
        .then(byteStreamToBinary),
    ).toEqual(SQLITE_FIXTURE);
  });

  test('setContents(Database, Database (missing))', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new MemoryStorage();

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
    expect(storage.setContents(selector, source)).rejects.toThrow(ResourceNotFoundError);
  });

  test('setContents(Database (missing), ByteStream)', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new MemoryStorage();

    await storage.start({ driver, events });

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    // Test --------------------------------------------------------------------

    // Assert that `setContents` rejects with a `ResourceNotFoundError`.
    expect(
      storage.setContents(selector, binaryToByteStream(SQLITE_FIXTURE)),
    ).rejects.toThrow(ResourceNotFoundError);
  });

  test('setContents(Database (missing), Uint8Array)', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new MemoryStorage();

    await storage.start({ driver, events });

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    // Test --------------------------------------------------------------------

    // Assert that `setContents` rejects with a `ResourceNotFoundError`.
    expect(storage.setContents(selector, SQLITE_FIXTURE)).rejects.toThrow(
      ResourceNotFoundError,
    );
  });

  test('setContents(Database (missing), Database)', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new MemoryStorage();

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
    expect(storage.setContents(selector, source)).rejects.toThrow(ResourceNotFoundError);
  });

  test('setContents(Database (missing), Database (missing))', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new MemoryStorage();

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
    expect(storage.setContents(selector, source)).rejects.toThrow(ResourceNotFoundError);
  });
});
