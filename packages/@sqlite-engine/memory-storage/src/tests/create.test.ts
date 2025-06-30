import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@sqlite-engine/bun-driver';
import {
  Resource,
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

    expect(storage.create(selector, stream)).resolves.toBeInstanceOf(Resource);

    // Ensure the contents were taken from the stream.
    expect(byteStreamToBinary(await storage.getContents(selector))).resolves.toEqual(
      SQLITE_FIXTURE,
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

    // Ensure that `.create` rejects with a `ResourceExistsError`.
    expect(storage.create(selector, stream)).rejects.toThrow(ResourceExistsError);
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

    // Ensure that `.create` rejects with a `ResourceNotFoundError`.
    expect(storage.create(selector, stream)).rejects.toThrow(ResourceNotFoundError);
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

    expect(storage.create(selector, SQLITE_FIXTURE)).resolves.toBeInstanceOf(Resource);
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

    // Ensure that `.create` rejects with a `ResourceExistsError`.
    expect(storage.create(selector, SQLITE_FIXTURE)).rejects.toThrow(ResourceExistsError);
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

    // Ensure that `.create` rejects with a `ResourceNotFoundError`.
    expect(storage.create(selector, SQLITE_FIXTURE)).rejects.toThrow(
      ResourceNotFoundError,
    );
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

    expect(storage.create(selector, sourceSelector)).resolves.toBeInstanceOf(Resource);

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

    // Ensure that `.create` rejects with a `ResourceNotFoundError`.
    expect(storage.create(selector, sourceSelector)).rejects.toThrow(
      ResourceNotFoundError,
    );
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

    // Ensure that `.create` rejects with a `ResourceExistsError`.
    expect(storage.create(selector, sourceSelector)).rejects.toThrow(ResourceExistsError);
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

    // Ensure that `.create` rejects with a `ResourceNotFoundError`.
    expect(storage.create(selector, sourceSelector)).rejects.toThrow(
      ResourceNotFoundError,
    );
  });

  test('create(Selector, Resource)', async () => {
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

    expect(storage.create(selector, sourceResource)).resolves.toBeInstanceOf(Resource);

    // Ensure the contents were taken from the source Resource.
    expect(await byteStreamToBinary(await storage.getContents(selector))).toEqual(
      await byteStreamToBinary(await sourceResource.getContents()),
    );
  });

  test('create(Selector, Resource (non-existing))', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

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
  });

  test('create(Selector (existing), Resource)', async () => {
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

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await storage.create(selector, SQLITE_FIXTURE);

    // Test --------------------------------------------------------------------

    // Ensure that `.create` rejects with a `ResourceExistsError`.
    expect(storage.create(selector, sourceResource)).rejects.toThrow(ResourceExistsError);
  });

  test('create(Selector (non-existing parent), Resource)', async () => {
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
  });

  test('create(Resource, ByteStream)', async () => {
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
  });

  test('create(Resource (existing), ByteStream)', async () => {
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

    // Test --------------------------------------------------------------------

    const stream = binaryToByteStream(SQLITE_FIXTURE);

    // Ensure that `.create` rejects with a `ResourceExistsError`.
    expect(storage.create(resource, stream)).rejects.toThrow(ResourceExistsError);
  });

  test('create(Resource (non-existing parent), ByteStream)', async () => {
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

    const resource = new Resource({
      selector,
      storage,
    });

    // Test --------------------------------------------------------------------

    const stream = binaryToByteStream(SQLITE_FIXTURE);

    // Ensure that `.create` rejects with a `ResourceNotFoundError`.
    expect(storage.create(resource, stream)).rejects.toThrow(ResourceNotFoundError);
  });

  test('create(Resource, Uint8Array)', async () => {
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

    const resource = new Resource({
      selector,
      storage,
    });

    expect(storage.create(resource, SQLITE_FIXTURE)).resolves.toBeInstanceOf(Resource);
  });

  test('create(Resource (existing), Uint8Array)', async () => {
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

    // Test --------------------------------------------------------------------

    // Ensure that `.create` rejects with a `ResourceExistsError`.
    expect(storage.create(resource, SQLITE_FIXTURE)).rejects.toThrow(ResourceExistsError);
  });

  test('create(Resource (non-existing parent), Uint8Array)', async () => {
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

    const resource = new Resource({
      selector,
      storage,
    });

    // Test --------------------------------------------------------------------

    // Ensure that `.create` rejects with a `ResourceNotFoundError`.
    expect(storage.create(resource, SQLITE_FIXTURE)).rejects.toThrow(
      ResourceNotFoundError,
    );
  });

  test('create(Resource, Selector)', async () => {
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

    const resource = new Resource({
      selector,
      storage,
    });

    expect(storage.create(resource, sourceSelector)).resolves.toBeInstanceOf(Resource);

    // Ensure the contents were taken from the source Resource.
    expect(await byteStreamToBinary(await storage.getContents(selector))).toEqual(
      await byteStreamToBinary(await sourceResource.getContents()),
    );
  });

  test('create(Resource, Selector (non-existing))', async () => {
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

    const resource = new Resource({
      selector,
      storage,
    });

    // Ensure that `.create` rejects with a `ResourceNotFoundError`.
    expect(storage.create(resource, sourceSelector)).rejects.toThrow(
      ResourceNotFoundError,
    );
  });

  test('create(Resource (existing), Selector)', async () => {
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

    const resource = new Resource({
      selector,
      storage,
    });

    await storage.create(selector, SQLITE_FIXTURE);

    // Test --------------------------------------------------------------------

    // Ensure that `.create` rejects with a `ResourceExistsError`.
    expect(storage.create(resource, sourceSelector)).rejects.toThrow(ResourceExistsError);
  });

  test('create(Resource (non-existing parent), Selector)', async () => {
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

    const resource = new Resource({
      selector,
      storage,
    });

    // Test --------------------------------------------------------------------

    // Ensure that `.create` rejects with a `ResourceNotFoundError`.
    expect(storage.create(resource, sourceSelector)).rejects.toThrow(
      ResourceNotFoundError,
    );
  });

  test('create(Resource, Resource)', async () => {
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

    const resource = new Resource({
      selector,
      storage,
    });

    expect(storage.create(resource, sourceResource)).resolves.toBeInstanceOf(Resource);

    // Ensure the contents were taken from the source Resource.
    expect(await byteStreamToBinary(await storage.getContents(selector))).toEqual(
      await byteStreamToBinary(await sourceResource.getContents()),
    );
  });

  test('create(Resource, Resource (non-existing))', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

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
  });

  test('create(Resource (existing), Resource)', async () => {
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
    expect(storage.create(resource, sourceResource)).rejects.toThrow(ResourceExistsError);
  });

  test('create(Resource (non-existing parent), Resource)', async () => {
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
  });
});
