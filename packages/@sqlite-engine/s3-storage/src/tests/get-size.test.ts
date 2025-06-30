import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import {
  Resource,
  ResourceNotFoundError,
  Selector,
  SQLITE_FIXTURE,
} from '@sqlite-engine/sdk';
import mock from 'fetch-mock';
import { S3Storage } from '@/index';

const MOCK_S3_STORAGE = {
  host: 'https://s3.acme.co/state',
  bucket: 'state',
  accessKeyId: crypto.randomUUID(),
  secretAccessKey: crypto.randomUUID(),
};

describe('S3Storage', () => {
  test('getSize(Selector)', async () => {
    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
        cache: ({ driver }) => new MemoryStorage({ driver }),
      });

      mock.headOnce(MOCK_S3_STORAGE.host, 200);

      await storage.start();

      // Test ------------------------------------------------------------------

      const resource = new Resource({
        storage,
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, {
        headers: {
          'content-length': SQLITE_FIXTURE.length.toString(),
          etag: '"1094b9d9d14d2e8d4ce01cfabb82b645"',
        },
      });

      // Assert that `storage.getSize(selector)` returns the expected size.
      expect(await storage.getSize(resource.selector)).toEqual(SQLITE_FIXTURE.length);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(2);
    } finally {
      // Cleanup --------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('getSize(Selector (cached))', async () => {
    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
        cache: ({ driver }) => new MemoryStorage({ driver }),
      });

      mock.headOnce(MOCK_S3_STORAGE.host, 200);

      await storage.start();

      // Test ------------------------------------------------------------------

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

      // Assert that `storage.getSize(selector)` returns the expected size.
      expect(await storage.getSize(resource.selector)).toEqual(SQLITE_FIXTURE.length);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(3);
    } finally {
      // Cleanup --------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('getSize(Selector (non-existing))', async () => {
    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
        cache: ({ driver }) => new MemoryStorage({ driver }),
      });

      mock.headOnce(MOCK_S3_STORAGE.host, 200);

      await storage.start();

      // Test ------------------------------------------------------------------

      const resource = new Resource({
        storage,
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, 404);

      // Assert that `storage.getSize(selector)` rejects with a `ResourceNotFoundError`.
      expect(storage.getSize(resource.selector)).rejects.toThrow(ResourceNotFoundError);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(2);
    } finally {
      // Cleanup --------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('getSize(Resource)', async () => {
    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
        cache: ({ driver }) => new MemoryStorage({ driver }),
      });

      mock.headOnce(MOCK_S3_STORAGE.host, 200);

      await storage.start();

      // Test ------------------------------------------------------------------

      const resource = new Resource({
        storage,
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, {
        headers: {
          'content-length': SQLITE_FIXTURE.length.toString(),
          etag: '"1094b9d9d14d2e8d4ce01cfabb82b645"',
        },
      });

      // Assert that `storage.getSize(resource)` returns the expected size.
      expect(await storage.getSize(resource)).toEqual(SQLITE_FIXTURE.length);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(2);
    } finally {
      // Cleanup --------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('getSize(Resource (cached))', async () => {
    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
        cache: ({ driver }) => new MemoryStorage({ driver }),
      });

      mock.headOnce(MOCK_S3_STORAGE.host, 200);

      await storage.start();

      // Test ------------------------------------------------------------------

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

      // Assert that `storage.getSize(resource)` returns the expected size.
      expect(await storage.getSize(resource)).toEqual(SQLITE_FIXTURE.length);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(3);
    } finally {
      // Cleanup --------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('getSize(Resource (non-existing))', async () => {
    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
        cache: ({ driver }) => new MemoryStorage({ driver }),
      });

      mock.headOnce(MOCK_S3_STORAGE.host, 200);

      await storage.start();

      // Test ------------------------------------------------------------------

      const resource = new Resource({
        storage,
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, 404);

      // Assert that `storage.getSize(resource)` rejects with a `ResourceNotFoundError`.
      expect(storage.getSize(resource)).rejects.toThrow(ResourceNotFoundError);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(2);
    } finally {
      // Cleanup --------------------------------------------------------------

      mock.hardReset();
    }
  });
});
