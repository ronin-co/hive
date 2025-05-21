import { describe, expect, test } from 'bun:test';
import { S3Storage } from '@/index';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { SQLITE_FIXTURE, Selector } from '@sqlite-engine/sdk';
import mock from 'fetch-mock';

const MOCK_S3_STORAGE = {
  host: 'https://s3.acme.co/state',
  bucket: 'state',
  accessKeyId: crypto.randomUUID(),
  secretAccessKey: crypto.randomUUID(),
};

describe('S3Storage.free()', () => {
  test('open resource', async () => {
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

      // Assert that `storage.free(selector)` resolves.
      await storage.free(selector);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(3);
    } finally {
      // Cleanup --------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('open resource with unsynchronized modifications', async () => {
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

      await storage.query(selector, {
        statements: ['CREATE TABLE samples (sample TEXT);'],
        transaction: 'DEFERRED',
        raw: false,
      });

      // Test ------------------------------------------------------------------

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, 200);

      const contents = await storage.getContents(selector);

      // Assert that `storage.free(selector)` resolves.
      await storage.free(selector);

      // Assert that the correct contents were uploaded to S3.
      expect(
        new Uint8Array(
          await new Response(
            (mock.callHistory.calls()[3]?.args[0] as { body: ReadableStream })?.body,
          ).arrayBuffer(),
        ),
      ).toEqual(new Uint8Array(contents));

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(4);
    } finally {
      // Cleanup --------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('resource not open', async () => {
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

      // Assert that `storage.free(selector)` resolves.
      await storage.free(selector);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(1);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });
});
