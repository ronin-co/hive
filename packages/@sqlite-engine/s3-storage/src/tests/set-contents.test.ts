import { describe, expect, test } from 'bun:test';
import { S3Storage } from '@/index';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { ResourceNotFoundError, SQLITE_FIXTURE, Selector } from '@sqlite-engine/sdk';
import mock from 'fetch-mock';

const MOCK_S3_STORAGE = {
  host: 'https://s3.acme.co/state',
  bucket: 'state',
  accessKeyId: crypto.randomUUID(),
  secretAccessKey: crypto.randomUUID(),
};

describe('S3Storage.setContents()', () => {
  test('update contents of resource provided as Uint8Array', async () => {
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

      const reference = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${reference.path}/db.sqlite`, 404);
      mock.putOnce(`${MOCK_S3_STORAGE.host}/${reference.path}/db.sqlite`, 200);

      const referenceDb = await storage.create(reference, SQLITE_FIXTURE);

      await storage.query(reference, {
        statements: ['CREATE TABLE samples (sample TEXT);'],
        transaction: 'DEFERRED',
        raw: false,
      });

      // Test ------------------------------------------------------------------

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, 200);

      // Assert that `storage.setContents(selector, contents)` resolves.
      await storage.setContents(selector, await referenceDb.getContents());

      // Assert that the correct contents were uploaded to S3.
      expect(
        new Uint8Array(
          await new Response(
            (mock.callHistory.calls()[5]?.args[0] as { body: ReadableStream })?.body,
          ).arrayBuffer(),
        ),
      ).toEqual(new Uint8Array(await referenceDb.getContents()));

      // Assert that the contents of the Resource have been updated locally.
      expect(await storage.getContents(selector)).toEqual(
        new Uint8Array(await referenceDb.getContents()),
      );

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(6);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('update contents of resource with contents of another resource with local state', async () => {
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

      const reference = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${reference.path}/db.sqlite`, 404);
      mock.putOnce(`${MOCK_S3_STORAGE.host}/${reference.path}/db.sqlite`, 200);

      const referenceDb = await storage.create(reference, SQLITE_FIXTURE);

      await storage.query(reference, {
        statements: ['CREATE TABLE samples (sample TEXT);'],
        transaction: 'DEFERRED',
        raw: false,
      });

      // Test ------------------------------------------------------------------

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, 200);

      // Assert that `storage.setContents(selector, reference)` resolves.
      await storage.setContents(selector, reference);

      // Assert that the correct contents were uploaded to S3.
      expect(
        new Uint8Array(
          await new Response(
            (mock.callHistory.calls()[5]?.args[0] as { body: ReadableStream })?.body,
          ).arrayBuffer(),
        ),
      ).toEqual(new Uint8Array(await referenceDb.getContents()));

      // Assert that the contents of the Resource have been updated locally.
      expect(await storage.getContents(selector)).toEqual(
        new Uint8Array(await referenceDb.getContents()),
      );

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(6);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('update contents of resource with contents of another resource without local state', async () => {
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

      const reference = new Selector({
        type: 'database',
        id: 'reference',
      });

      // Test ------------------------------------------------------------------

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, 200);
      mock.getOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, {
        body: SQLITE_FIXTURE,
      });

      // Assert that `storage.setContents(selector, reference)` resolves.
      await storage.setContents(selector, reference);

      // Assert that the correct contents were uploaded to S3.
      expect(
        mock.callHistory.calls()[3]?.request?.headers.get('x-amz-copy-source'),
      ).toEqual(`/${MOCK_S3_STORAGE.bucket}/${reference.path}/db.sqlite`);

      // Assert that the contents of the Resource have been updated locally.
      expect(await storage.getContents(selector)).toEqual(new Uint8Array(SQLITE_FIXTURE));

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(5);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('update contents of resource with contents of another resource that does not exist', async () => {
    try {
      // Setup -------------------------------------------------------------------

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

      const reference = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Test --------------------------------------------------------------------

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, 404);

      // Assert that `storage.setContents(selector, reference)` throws a `ResourceNotFoundError`.
      expect(storage.setContents(selector, reference)).rejects.toThrow(
        ResourceNotFoundError,
      );

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(4);
    } finally {
      // Cleanup -----------------------------------------------------------------

      mock.hardReset();
    }
  });
});
