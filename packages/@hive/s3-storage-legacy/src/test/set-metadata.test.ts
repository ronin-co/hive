import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@hive/bun-driver';
import { MemoryStorage } from '@hive/memory-storage';
import { ResourceNotFoundError } from '@hive/sdk/errors';
import { Selector } from '@hive/sdk/selector';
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
  test('setMetadata(Database, DatabaseMetadata)', async () => {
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

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Test ------------------------------------------------------------------

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/metadata.json`, 200);

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, 200);

      // Assert that `setMetadata` resolves the updated metadata.
      expect(
        await storage.setMetadata(selector, {
          createdAt: new Date().toISOString(),
        }),
      ).toEqual({
        size: expect.any(Number),
        createdAt: expect.any(String),
      });

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(4);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });

  test('setMetadata(Database (cached), DatabaseMetadata)', async () => {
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

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Test ------------------------------------------------------------------

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/metadata.json`, 200);

      await storage.create(selector);

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, 200);

      // Assert that `setMetadata` resolves the updated metadata.
      expect(
        await storage.setMetadata(selector, {
          createdAt: new Date().toISOString(),
        }),
      ).toEqual({
        size: expect.any(Number),
        createdAt: expect.any(String),
      });

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(5);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });

  test('setMetadata(Database (non-existing), DatabaseMetadata)', async () => {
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

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Test ------------------------------------------------------------------

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, 404);

      // Assert that `setMetadata` rejects with a `ResourceNotFoundError`.
      expect(
        storage.setMetadata(selector, {
          createdAt: new Date().toISOString(),
        }),
      ).rejects.toThrow(ResourceNotFoundError);

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(2);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });

  test('setMetadata(Namespace, NamespaceMetadata)', async () => {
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

      const selector = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      // Test ------------------------------------------------------------------

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/metadata.json`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/metadata.json`, 200);

      // Assert that `setMetadata` resolves the updated metadata.
      expect(
        await storage.setMetadata(selector, {
          createdAt: new Date().toISOString(),
        }),
      ).toEqual({
        createdAt: expect.any(String),
      });

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(3);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });

  test('setMetadata(Namespace (cached), NamespaceMetadata)', async () => {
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

      const selector = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      // Test ------------------------------------------------------------------

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/metadata.json`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/metadata.json`, 200);

      await storage.create(selector);

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/metadata.json`, 200);

      // Assert that `setMetadata` resolves the updated metadata.
      expect(
        await storage.setMetadata(selector, {
          createdAt: new Date().toISOString(),
        }),
      ).toEqual({
        createdAt: expect.any(String),
      });

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(4);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });

  test('setMetadata(Namespace (non-existing), NamespaceMetadata)', async () => {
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

      const selector = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      // Test ------------------------------------------------------------------

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/metadata.json`, 404);

      // Assert that `setMetadata` rejects with a `ResourceNotFoundError`.
      expect(
        storage.setMetadata(selector, {
          createdAt: new Date().toISOString(),
        }),
      ).rejects.toThrow(ResourceNotFoundError);

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(2);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });
});
