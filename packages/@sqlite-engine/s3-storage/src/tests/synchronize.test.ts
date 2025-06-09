import { describe, expect, test } from 'bun:test';
import { S3Storage } from '@/index';
import { ObjectNotAccessibleError } from '@/lib/client';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { Resource, SQLITE_FIXTURE, Selector } from '@sqlite-engine/sdk';
import mock from 'fetch-mock';
import { MemoryStorage } from '@sqlite-engine/memory-storage';

const MOCK_S3_STORAGE = {
  host: 'https://s3.acme.co/state',
  bucket: 'state',
  accessKeyId: crypto.randomUUID(),
  secretAccessKey: crypto.randomUUID(),
};

describe('S3Storage', () => {
  test('synchronize(Selector (not due yet))', async () => {
    try {
      // Setup ---------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
        cache: ({ driver }) => new MemoryStorage({ driver }),
      });

      mock.headOnce(MOCK_S3_STORAGE.host, 200);

      await storage.start();

      const resource = new Resource({
        storage,
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, 404);
      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, 200);

      await storage.create(resource, SQLITE_FIXTURE);

      await storage.query(resource.selector, {
        statements: ['CREATE TABLE samples (sample TEXT);'],
        transaction: 'DEFERRED',
        raw: false,
      });

      // Test ----------------------------------------------------------------

      await storage.synchronize({ resource: resource.selector });

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(3);
    } finally {
      // Cleanup -------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('synchronize(Selector (not due yet), { force: true })', async () => {
    try {
      // Setup ---------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
        cache: ({ driver }) => new MemoryStorage({ driver }),
      });

      mock.headOnce(MOCK_S3_STORAGE.host, 200);

      await storage.start();

      const resource = new Resource({
        storage,
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, 404);
      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, 200);

      await storage.create(resource, SQLITE_FIXTURE);

      await storage.query(resource.selector, {
        statements: ['CREATE TABLE samples (sample TEXT);'],
        transaction: 'DEFERRED',
        raw: false,
      });

      // Test ----------------------------------------------------------------

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, 200);

      // Assert that `synchronize` resolves.
      await storage.synchronize({ resource: resource.selector, force: true });

      // Assert that the binary contents were uploaded.
      expect(
        new Uint8Array((await mock.callHistory.calls()[2]?.request?.arrayBuffer())!),
      ).toEqual(SQLITE_FIXTURE);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(4);
    } finally {
      // Cleanup -------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('synchronize(Selector (not due yet), { force: true }) (error)', async () => {
    try {
      // Setup ---------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
        cache: ({ driver }) => new MemoryStorage({ driver }),
      });

      mock.headOnce(MOCK_S3_STORAGE.host, 200);

      await storage.start();

      const resource = new Resource({
        storage,
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, 404);
      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, 200);

      await storage.create(resource, SQLITE_FIXTURE);

      await storage.query(resource.selector, {
        statements: ['CREATE TABLE samples (sample TEXT);'],
        transaction: 'DEFERRED',
        raw: false,
      });

      // Test ----------------------------------------------------------------

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, 403);

      // Assert that `synchronize` rejects with an `ObjectNotAccessibleError`.
      expect(
        storage.synchronize({ resource: resource.selector, force: true }),
      ).rejects.toThrow(ObjectNotAccessibleError);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(4);
    } finally {
      // Cleanup -------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('synchronize(null)', async () => {
    try {
      // Setup ---------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
        cache: ({ driver }) => new MemoryStorage({ driver }),
      });

      mock.headOnce(MOCK_S3_STORAGE.host, 200);

      await storage.start();

      const resource = new Resource({
        storage,
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, 404);
      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, 200);

      await storage.create(resource, SQLITE_FIXTURE);

      await storage.query(resource.selector, {
        statements: ['CREATE TABLE samples (sample TEXT);'],
        transaction: 'DEFERRED',
        raw: false,
      });

      // Test ----------------------------------------------------------------

      await storage.synchronize();

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(3);
    } finally {
      // Cleanup -------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('synchronize(null (none due yet), { force: true })', async () => {
    try {
      // Setup ---------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
        cache: ({ driver }) => new MemoryStorage({ driver }),
      });

      mock.headOnce(MOCK_S3_STORAGE.host, 200);

      await storage.start();

      const resource = new Resource({
        storage,
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, 404);
      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, 200);

      await storage.create(resource, SQLITE_FIXTURE);

      await storage.query(resource.selector, {
        statements: ['CREATE TABLE samples (sample TEXT);'],
        transaction: 'DEFERRED',
        raw: false,
      });

      // Test ----------------------------------------------------------------

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, 200);

      await storage.synchronize({ force: true });

      // Assert that the binary contents were uploaded.
      expect(
        new Uint8Array((await mock.callHistory.calls()[2]?.request?.arrayBuffer())!),
      ).toEqual(SQLITE_FIXTURE);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(4);
    } finally {
      // Cleanup -------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('synchronize(null (none due yet), { force: true }) (error)', async () => {
    try {
      // Setup ---------------------------------------------------------------

      const errors = new Array<Error>();

      mock.mockGlobal();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
        onError: (event) => {
          errors.push(event.error);
        },
        cache: ({ driver }) => new MemoryStorage({ driver }),
      });

      mock.headOnce(MOCK_S3_STORAGE.host, 200);

      await storage.start();

      const resource = new Resource({
        storage,
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, 404);
      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, 200);

      await storage.create(resource, SQLITE_FIXTURE);

      await storage.query(resource.selector, {
        statements: ['CREATE TABLE samples (sample TEXT);'],
        transaction: 'DEFERRED',
        raw: false,
      });

      // Test ----------------------------------------------------------------

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, 403);

      // Assert that `synchronize` resolves.
      await storage.synchronize({ force: true });

      // Assert that the error was emitted.
      expect(errors).toHaveLength(1);
      expect(errors[0]).toBeInstanceOf(ObjectNotAccessibleError);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(4);
    } finally {
      // Cleanup -------------------------------------------------------------

      mock.hardReset();
    }
  });
});
