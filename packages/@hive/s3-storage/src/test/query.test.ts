import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@hive/bun-driver';
import { MemoryStorage } from '@hive/memory-storage';
import { ResourceNotFoundError } from '@hive/sdk/errors';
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
  test('query(Database, Transaction (read))', async () => {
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

      mock.getOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, {
        body: SQLITE_FIXTURE,
      });

      mock.getOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/metadata.json`, {
        body: JSON.stringify({}),
      });

      // Assert `query` resolves with the expected results.
      expect(
        await storage.query<[{ 1: number }]>(selector, {
          statements: [{ sql: 'SELECT 1', params: null, method: 'all' }],
          mode: 'DEFERRED',
        }),
      ).toEqual([
        { statement: { sql: 'SELECT 1', params: null, method: 'all' }, rows: [{ 1: 1 }] },
      ]);

      // Assert that no modification was recorded.
      expect(storage.managed.get(selector.key)!.modifications.pending).toBe(0);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(3);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });

  test('query(Database, Transaction (write))', async () => {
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

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/metadata.json`, 200);

      await storage.create(selector, {
        contents: SQLITE_FIXTURE,
        metadata: null,
      });

      // Test ------------------------------------------------------------------

      // Assert `query` resolves with the expected results.
      expect(
        await storage.query<[{ 1: number }]>(selector, {
          statements: [
            { sql: 'CREATE TABLE samples (sample TEXT);', params: null, method: 'all' },
          ],
          mode: 'DEFERRED',
        }),
      ).toEqual([
        {
          statement: {
            sql: 'CREATE TABLE samples (sample TEXT);',
            params: null,
            method: 'all',
          },
          rows: [],
        },
      ]);

      // Assert that the modification was recorded.
      expect(storage.managed.get(selector.key)!.modifications.pending).toBe(1);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(4);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });

  test('query(Database (cached), Transaction (read))', async () => {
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

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/metadata.json`, 200);

      await storage.create(selector, {
        contents: SQLITE_FIXTURE,
        metadata: null,
      });

      // Test ------------------------------------------------------------------

      // Assert `query` resolves with the expected results.
      expect(
        await storage.query<[{ 1: number }]>(selector, {
          statements: [{ sql: 'SELECT 1', params: null, method: 'all' }],
          mode: 'DEFERRED',
        }),
      ).toEqual([
        { statement: { sql: 'SELECT 1', params: null, method: 'all' }, rows: [{ 1: 1 }] },
      ]);

      // Assert that no modification was recorded.
      expect(storage.managed.get(selector.key)!.modifications.pending).toBe(0);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(4);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });

  test('query(Database (cached), Transaction (write))', async () => {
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

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/metadata.json`, 200);

      await storage.create(selector, {
        contents: SQLITE_FIXTURE,
        metadata: null,
      });

      // Test ------------------------------------------------------------------

      // Assert `query` resolves with the expected results.
      expect(
        await storage.query<[{ 1: number }]>(selector, {
          statements: [
            { sql: 'CREATE TABLE samples (sample TEXT);', params: null, method: 'all' },
          ],
          mode: 'DEFERRED',
        }),
      ).toEqual([
        {
          statement: {
            sql: 'CREATE TABLE samples (sample TEXT);',
            params: null,
            method: 'all',
          },
          rows: [],
        },
      ]);

      // Assert that the modification was recorded.
      expect(storage.managed.get(selector.key)!.modifications.pending).toBe(1);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(4);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });

  test('query(Database (non-existing), Transaction (read))', async () => {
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

      mock.getOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, 404);

      mock.getOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/metadata.json`, 404);

      // Assert `query` rejects with a `ResourceNotFoundError`.
      expect(
        storage.query<[{ 1: number }]>(selector, {
          statements: [{ sql: 'SELECT 1', params: null, method: 'all' }],
          mode: 'DEFERRED',
        }),
      ).rejects.toThrow(ResourceNotFoundError);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });

  test('query(Database (non-existing), Transaction (write))', async () => {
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

      mock.getOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, 404);

      mock.getOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/metadata.json`, 404);

      // Assert `query` rejects with a `ResourceNotFoundError`.
      expect(
        storage.query<[{ 1: number }]>(selector, {
          statements: [
            { sql: 'CREATE TABLE samples (sample TEXT);', params: null, method: 'all' },
          ],
          mode: 'DEFERRED',
        }),
      ).rejects.toThrow(ResourceNotFoundError);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });
});
