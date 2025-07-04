import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import {
  Database,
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
  test('get(Database)', async () => {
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

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      mock.getOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, {
        body: SQLITE_FIXTURE,
      });

      mock.getOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/metadata.json`, {
        body: JSON.stringify({
          size: SQLITE_FIXTURE.length,
        }),
      });

      // Assert that `storage.get(selector)` returns a `Resource` instance.
      expect(await storage.get(selector)).toBeInstanceOf(Database);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(3);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('get(Database (cached))', async () => {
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

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/metadata.json`, 200);

      // TODO (@juriadams): Remove with proper staleness-check.
      mock.getOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, {
        body: SQLITE_FIXTURE,
      });

      mock.getOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/metadata.json`, {
        body: JSON.stringify({}),
      });

      await storage.create(selector, {
        contents: SQLITE_FIXTURE,
        metadata: null,
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, {
        headers: {
          'content-length': SQLITE_FIXTURE.length.toString(),
          etag: '"1094b9d9d14d2e8d4ce01cfabb82b645"',
        },
      });

      // Assert that `storage.get(selector)` returns a `Resource` instance.
      expect(await storage.get(selector)).toBeInstanceOf(Database);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(6);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('get(Database (cached but stale))', async () => {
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

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, {
        body: SQLITE_FIXTURE,
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/metadata.json`, 200);

      await storage.create(selector, {
        contents: SQLITE_FIXTURE,
        metadata: null,
      });

      mock.getOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, {
        body: SQLITE_FIXTURE,
      });

      mock.getOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/metadata.json`, {
        body: JSON.stringify({}),
      });

      // Assert that `storage.get(selector)` returns a `Resource` instance.
      expect(await storage.get(selector)).toBeInstanceOf(Database);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(6);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('get(Database (non-existing))', async () => {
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

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      mock.getOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, 404);

      mock.getOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/metadata.json`, 404);

      // Assert that `storage.get(selector)` rejects with a `ResourceNotFoundError`.
      expect(storage.get(selector)).rejects.toThrow(ResourceNotFoundError);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(3);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });
});
