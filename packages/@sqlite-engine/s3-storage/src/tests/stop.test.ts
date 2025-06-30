import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import { Resource, Selector, SQLITE_FIXTURE } from '@sqlite-engine/sdk';
import mock from 'fetch-mock';
import { S3Storage } from '@/index';

const MOCK_S3_STORAGE = {
  host: 'https://s3.acme.co/state',
  bucket: 'state',
  accessKeyId: crypto.randomUUID(),
  secretAccessKey: crypto.randomUUID(),
};

describe('S3Storage', () => {
  test('stop()', async () => {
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

      // Assert `.stop` resolves the `S3Storage` instance.
      expect(storage.stop()).resolves.toBe(storage);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(1);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('stop() (already stopped)', async () => {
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

      await storage.stop();

      // Test ------------------------------------------------------------------

      // Assert `.stop` resolves the `S3Storage` instance.
      expect(storage.stop()).resolves.toBe(storage);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(1);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('stop() (with modifications)', async () => {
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

      await storage.query(resource.selector, {
        statements: ['CREATE TABLE samples (sample TEXT);'],
        transaction: 'DEFERRED',
        raw: false,
      });

      // Test ------------------------------------------------------------------

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, 200);

      // Assert `.stop` resolves the `S3Storage` instance.
      expect(storage.stop()).resolves.toBe(storage);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(4);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });
});
