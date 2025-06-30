import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@sqlite-engine/bun-driver';
import {
  Database,
  ResourceExistsError,
  ResourceNotFoundError,
  Selector,
  SQLITE_FIXTURE,
} from '@sqlite-engine/sdk';
import { binaryToByteStream, byteStreamToBinary } from '@sqlite-engine/streams';
import { MemoryStorage } from '@/index';

describe('MemoryStorage', () => {
  test('create(Selector, ByteStream)', async () => {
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

    // Assert that `.create(Selector, ByteStream)` returns a Database.
    expect(storage.create(selector, stream)).resolves.toBeInstanceOf(Database);

    // Ensure the contents were taken from the stream.
    expect(byteStreamToBinary(await storage.getContents(selector))).resolves.toEqual(
      SQLITE_FIXTURE,
    );
  });

  test('create(Selector, Uint8Array)', async () => {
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

    // Assert that `.create(Selector, Uint8Array)` returns a Database.
    expect(storage.create(selector, SQLITE_FIXTURE)).resolves.toBeInstanceOf(Database);
  });

  test('create(Selector, Selector)', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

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

    // Assert that `.create(Selector, Selector)` returns a Database.
    expect(storage.create(selector, sourceSelector)).resolves.toBeInstanceOf(Database);

    // Ensure the contents were taken from the source Resource.
    expect(await byteStreamToBinary(await storage.getContents(selector))).toEqual(
      await byteStreamToBinary(await sourceResource.getContents()),
    );
  });

  test('create(Selector, Selector (non-existing))', async () => {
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

    // Ensure that `.create(Selector, Selector (non-existing))` rejects with a
    // `ResourceNotFoundError`.
    expect(storage.create(selector, sourceSelector)).rejects.toThrow(
      ResourceNotFoundError,
    );
  });

  test('create(Selector (existing), ByteStream)', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await storage.create(selector, SQLITE_FIXTURE);

    // Test --------------------------------------------------------------------

    const stream = binaryToByteStream(SQLITE_FIXTURE);

    // Ensure that `.create(Selector (existing), ByteStream)` rejects with a
    // `ResourceExistsError`.
    expect(storage.create(selector, stream)).rejects.toThrow(ResourceExistsError);
  });

  test('create(Selector (existing), Uint8Array)', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await storage.create(selector, SQLITE_FIXTURE);

    // Test --------------------------------------------------------------------

    // Ensure that `.create(Selector, Uint8Array)` rejects with a `ResourceExistsError`.
    expect(storage.create(selector, SQLITE_FIXTURE)).rejects.toThrow(ResourceExistsError);
  });

  test('create(Selector (existing), Selector)', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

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

    // Ensure that `.create(Selector (existing), Selector)` rejects with a
    // `ResourceExistsError`.
    expect(storage.create(selector, sourceSelector)).rejects.toThrow(ResourceExistsError);
  });

  test('create(Selector (non-existing parent), ByteStream)', async () => {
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

    // Ensure that `.create(Selector (non-existing parent), ByteStream)` rejects
    // with a `ResourceNotFoundError`.
    expect(storage.create(selector, stream)).rejects.toThrow(ResourceNotFoundError);
  });

  test('create(Selector (non-existing parent), Uint8Array)', async () => {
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

    // Ensure that `.create(Selector (non-existing parent), Uint8Array)` rejects
    // with a `ResourceNotFoundError`.
    expect(storage.create(selector, SQLITE_FIXTURE)).rejects.toThrow(
      ResourceNotFoundError,
    );
  });

  test('create(Selector (non-existing parent), Selector)', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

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

    // Ensure that `.create(Selector (non-existing parent), Selector)` rejects
    // with a `ResourceNotFoundError`.
    expect(storage.create(selector, sourceSelector)).rejects.toThrow(
      ResourceNotFoundError,
    );
  });
});
