import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { ResourceNotFoundError, Selector, SQLITE_FIXTURE } from '@sqlite-engine/sdk';
import { binaryToByteStream, byteStreamToBinary } from '@sqlite-engine/streams';
import { MemoryStorage } from '@/index';

describe('MemoryStorage', () => {
  test('setContents(Selector, ByteStream)', async () => {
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

    await storage.query(selector, {
      statements: ['CREATE TABLE samples (sample TEXT);'],
      transaction: 'DEFERRED',
      raw: false,
    });

    // Test --------------------------------------------------------------------

    // Assert that `.setContents(Selector, ByteStream)` resolves.
    await storage.setContents(selector, binaryToByteStream(SQLITE_FIXTURE));

    // Assert that the contents were updated.
    expect(byteStreamToBinary(await storage.getContents(selector))).resolves.toEqual(
      SQLITE_FIXTURE,
    );
  });

  test('setContents(Selector, Uint8Array)', async () => {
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

    await storage.query(selector, {
      statements: ['CREATE TABLE samples (sample TEXT);'],
      transaction: 'DEFERRED',
      raw: false,
    });

    // Test --------------------------------------------------------------------

    // Assert that `.setContents(Selector, Uint8Array)` resolves.
    await storage.setContents(selector, SQLITE_FIXTURE);

    // Assert that the contents were updated.
    expect(byteStreamToBinary(await storage.getContents(selector))).resolves.toEqual(
      SQLITE_FIXTURE,
    );
  });

  test('setContents(Selector, Selector)', async () => {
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

    // Assert that `.setContents(Selector, Selector)` resolves.
    await storage.setContents(selector, source);

    // Assert that the contents were updated.
    expect(byteStreamToBinary(await storage.getContents(selector))).resolves.toEqual(
      SQLITE_FIXTURE,
    );
  });

  test('setContents(Selector, Selector (non-existing))', async () => {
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

    // Assert that `.setContents(Selector, Selector (non-existing))` rejects
    // with a `ResourceNotFoundError`.
    expect(storage.setContents(selector, source)).rejects.toThrow(ResourceNotFoundError);
  });

  test('setContents(Selector (non-existing), ByteStream)', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    // Test --------------------------------------------------------------------

    // Assert that `.setContents(Selector (non-existing), ByteStream)` rejects
    // with a `ResourceNotFoundError`.
    expect(
      storage.setContents(selector, binaryToByteStream(SQLITE_FIXTURE)),
    ).rejects.toThrow(ResourceNotFoundError);
  });

  test('setContents(Selector (non-existing), Uint8Array)', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    // Test --------------------------------------------------------------------

    // Assert that `.setContents(Selector (non-existing), Uint8Array)` rejects
    // with a `ResourceNotFoundError`.
    expect(storage.setContents(selector, SQLITE_FIXTURE)).rejects.toThrow(
      ResourceNotFoundError,
    );
  });

  test('setContents(Selector (non-existing), Selector)', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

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

    // Assert that `.setContents(Selector (non-existing), Selector)` rejects
    // with a `ResourceNotFoundError`.
    expect(storage.setContents(selector, source)).rejects.toThrow(ResourceNotFoundError);
  });
});
