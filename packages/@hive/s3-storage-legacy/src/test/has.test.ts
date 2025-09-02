import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@hive/bun-driver';
import { MemoryStorage } from '@hive/memory-storage';
import { Selector } from '@hive/sdk/selector';
import { SQLITE_FIXTURE } from '@hive/sdk/sqlite';
import { sleep } from 'bun';
import mock from 'fetch-mock';
import { S3Storage } from '@/index';

const MOCK_S3_STORAGE = {
  host: 'https://s3.acme.co/state',
  bucket: 'state',
  accessKeyId: crypto.randomUUID(),
  secretAccessKey: crypto.randomUUID(),
};

describe('S3Storage', () => {
  test('has(Database)', async () => {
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

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, 200);

      // Assert that `has` returns `true`.
      expect(await storage.has(selector)).toBe(true);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(2);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });

  test('has(Database (cached))', async () => {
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

      await storage.create(selector, {
        contents: SQLITE_FIXTURE,
        metadata: null,
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, 200);

      // Assert that `has` returns `true`.
      expect(await storage.has(selector)).toBe(true);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(5);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });

  test('has(Database (non-existing))', async () => {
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

      // Assert that `has` returns `false`.
      expect(await storage.has(selector)).toBe(false);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(2);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });

  test('has(Namespace)', async () => {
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
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/metadata.json`, 200);

      // Assert that `has` returns `true`.
      expect(await storage.has(selector)).toBe(true);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(2);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });

  test('has(Namespace (cached))', async () => {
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
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/metadata.json`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/metadata.json`, 200);

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/metadata.json`, 200);

      await storage.create(selector);

      // Assert that `has` returns `true`.
      expect(await storage.has(selector)).toBe(true);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(4);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });

  test('has(Namespace (non-existing))', async () => {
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
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/metadata.json`, 404);

      // Assert that `has` returns `false`.
      expect(await storage.has(selector)).toBe(false);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(2);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });
});
