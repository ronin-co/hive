import { describe, test, expect } from 'bun:test';
import { S3Storage } from '@/index';
import { BunDriver } from '@sqlite-engine/bun-driver';
import mock from 'fetch-mock';
import { Selector, SQLITE_FIXTURE, ResourceNotFoundError } from '@sqlite-engine/sdk';

const MOCK_S3_STORAGE = {
  host: 'https://s3.acme.co/state',
  bucket: 'state',
  accessKeyId: crypto.randomUUID(),
  secretAccessKey: crypto.randomUUID(),
};

describe('S3Storage.getHash()', () => {
  test('resource exists', async () => {
    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
      });

      mock.headOnce(MOCK_S3_STORAGE.host, 200);

      await storage.start();

      // Test ------------------------------------------------------------------

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, {
        headers: {
          'content-length': SQLITE_FIXTURE.length.toString(),
          etag: '"1094b9d9d14d2e8d4ce01cfabb82b645"',
        },
      });

      // Assert that `storage.getHash(selector)` returns the expected hash.
      expect(await storage.getHash(selector)).toEqual(
        'md5:1094b9d9d14d2e8d4ce01cfabb82b645',
      );

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(2);
    } finally {
      // Cleanup --------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('resource exists and is open', async () => {
    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
      });

      mock.headOnce(MOCK_S3_STORAGE.host, 200);

      await storage.start();

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, 404);
      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, 200);

      await storage.create(selector, SQLITE_FIXTURE);

      // Test ------------------------------------------------------------------

      // Assert that `storage.getHash(selector)` returns the expected hash.
      expect(await storage.getHash(selector)).toEqual(
        'md5:1094b9d9d14d2e8d4ce01cfabb82b645',
      );

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(3);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('resource does not exist', async () => {
    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
      });

      mock.headOnce(MOCK_S3_STORAGE.host, 200);

      await storage.start();

      // Test ------------------------------------------------------------------

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, 404);

      // Assert that `storage.getHash(selector)` throws a `ResourceNotFoundError`.
      expect(storage.getHash(selector)).rejects.toThrow(ResourceNotFoundError);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(2);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });
});
