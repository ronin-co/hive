import { describe, expect, test } from 'bun:test';
import { S3Storage } from '@/index';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import { Resource, SQLITE_FIXTURE, Selector } from '@sqlite-engine/sdk';
import mock from 'fetch-mock';

const MOCK_S3_STORAGE = {
  host: 'https://s3.acme.co/state',
  bucket: 'state',
  accessKeyId: crypto.randomUUID(),
  secretAccessKey: crypto.randomUUID(),
};

describe('S3Storage', () => {
  test('free(Selector)', async () => {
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

      const resource = new Resource({
        storage,
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
      });

      // Test ------------------------------------------------------------------

      // Assert that `storage.free(selector)` resolves.
      await storage.free(resource.selector);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(1);
    } finally {
      // Cleanup --------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('free(Selector (cached))', async () => {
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

      // Test ------------------------------------------------------------------

      // Assert that `storage.free(selector)` resolves.
      await storage.free(resource.selector);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(3);
    } finally {
      // Cleanup --------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('free(Selector (cached, with modifications))', async () => {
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

      // Test ------------------------------------------------------------------

      // Modify the Resource.
      await storage.query(resource.selector, {
        statements: ['CREATE TABLE samples (sample TEXT);'],
        transaction: 'DEFERRED',
        raw: false,
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, 200);

      // Assert that `storage.free(selector)` resolves.
      await storage.free(resource.selector);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(4);
    } finally {
      // Cleanup --------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('free(Selector (non-existent))', async () => {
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

      // Test ------------------------------------------------------------------

      // Assert that `storage.free(selector)` resolves.
      await storage.free(resource.selector);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(3);
    } finally {
      // Cleanup --------------------------------------------------------------

      mock.hardReset();
    }
  });
});
