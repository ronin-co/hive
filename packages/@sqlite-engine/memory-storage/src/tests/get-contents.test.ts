import { describe, expect, test } from 'bun:test';
import { MemoryStorage } from '@/index';
import { BunDriver } from '@sqlite-engine/bun-driver';
import {
  Resource,
  ResourceNotFoundError,
  SQLITE_FIXTURE,
  Selector,
} from '@sqlite-engine/sdk';
import { ByteStream, byteStreamToBinary } from '@sqlite-engine/streams';

describe('MemoryStorage', () => {
  test('getContents(Selector)', async () => {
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

    // Assert that `storage.getContents(selector)` resolves.
    const contents = await storage.getContents(selector);

    // Assert that `storage.getContents(selector)` resolves a `ByteStream`.
    expect(contents).toBeInstanceOf(ByteStream);

    // Assert that the current contents of the Database are returned.
    expect(await byteStreamToBinary(contents)).not.toEqual(SQLITE_FIXTURE);
  });

  test('getContents(Selector (non-existing))', async () => {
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

    // Assert that `storage.getContents(selector)` throws a `ResourceNotFoundError`.
    expect(storage.getContents(selector)).rejects.toThrow(ResourceNotFoundError);
  });

  test('getContents(Resource)', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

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

    await storage.query(resource, {
      statements: ['CREATE TABLE samples (sample TEXT);'],
      transaction: 'DEFERRED',
      raw: false,
    });

    // Test --------------------------------------------------------------------

    // Assert that `storage.getContents(resource)` resolves.
    const contents = await storage.getContents(resource);

    // Assert that `storage.getContents(resource)` resolves a `ByteStream`.
    expect(contents).toBeInstanceOf(ByteStream);

    // Assert that the current contents of the Database are returned.
    expect(await byteStreamToBinary(contents)).not.toEqual(SQLITE_FIXTURE);
  });

  test('getContents(Resource (non-existing))', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    const resource = new Resource({
      selector,
      storage,
    });

    // Test --------------------------------------------------------------------

    // Assert that `storage.getContents(resource)` throws a `ResourceNotFoundError`.
    expect(storage.getContents(resource)).rejects.toThrow(ResourceNotFoundError);
  });
});
