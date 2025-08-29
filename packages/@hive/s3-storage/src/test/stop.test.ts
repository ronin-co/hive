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
  test('stop()', async () => {
    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      mock.headOnce(MOCK_S3_STORAGE.host, 200);

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
        cache: ({ driver }) => new MemoryStorage({ driver }),
      });

      await storage.start();

      // Test ------------------------------------------------------------------

      // Assert `stop` resolves the `S3Storage` instance.
      expect(await storage.stop()).toBe(storage);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(1);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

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

      // Assert `stop` resolves the `S3Storage` instance.
      expect(await storage.stop()).toBe(storage);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(1);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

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

      const resource = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/db.sqlite`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/metadata.json`, 200);

      await storage.create(resource, {
        contents: SQLITE_FIXTURE,
        metadata: null,
      });

      await storage.query(resource, {
        statements: [
          { sql: 'CREATE TABLE samples (sample TEXT);', params: null, method: 'all' },
        ],
        mode: 'DEFERRED',
      });

      // Test ------------------------------------------------------------------

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/metadata.json`, 200);

      // Assert `stop` resolves the `S3Storage` instance.
      expect(await storage.stop()).toBe(storage);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(6);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });
});
