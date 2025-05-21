import { describe, test, expect } from 'bun:test';
import { S3Storage } from '@/index';
import { BunDriver } from '@sqlite-engine/bun-driver';
import mock from 'fetch-mock';
import { Selector, SQLITE_FIXTURE } from '@sqlite-engine/sdk';
import { ObjectNotAccessibleError } from '@/lib/client';

const MOCK_S3_STORAGE = {
  host: 'https://s3.acme.co/state',
  bucket: 'state',
  accessKeyId: crypto.randomUUID(),
  secretAccessKey: crypto.randomUUID(),
};

describe('S3Storage.synchronize()', () => {
  describe('specific resource', () => {
    test('synchronize resource not due for synchronization', async () => {
      try {
        // Setup ---------------------------------------------------------------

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

        // Test ----------------------------------------------------------------

        await storage.synchronize({ resource: selector });

        // Assert that all expected requests were made.
        expect(mock.callHistory.calls()).toHaveLength(3);
      } finally {
        // Cleanup -------------------------------------------------------------

        mock.hardReset();
      }
    });

    test('synchronize resource not due for synchronization (force=true)', async () => {
      try {
        // Setup ---------------------------------------------------------------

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

        // Test ----------------------------------------------------------------

        mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, 200);

        await storage.synchronize({ resource: selector, force: true });

        // Assert that all expected requests were made.
        expect(mock.callHistory.calls()).toHaveLength(4);
      } finally {
        // Cleanup -------------------------------------------------------------

        mock.hardReset();
      }
    });

    test('synchronize resource not due for synchronization (force=true) and error', async () => {
      try {
        // Setup ---------------------------------------------------------------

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

        // Test ----------------------------------------------------------------

        mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, 403);

        // Assert that `synchronize` rejects with an `ObjectNotAccessibleError`.
        expect(storage.synchronize({ resource: selector, force: true })).rejects.toThrow(
          ObjectNotAccessibleError,
        );

        // Assert that all expected requests were made.
        expect(mock.callHistory.calls()).toHaveLength(4);
      } finally {
        // Cleanup -------------------------------------------------------------

        mock.hardReset();
      }
    });
  });

  test('synchronize all resources with none being due for synchronization', async () => {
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

    await storage.query(selector, {
      statements: ['CREATE TABLE samples (sample TEXT);'],
      transaction: 'DEFERRED',
      raw: false,
    });

    // Test --------------------------------------------------------------------

    await storage.synchronize();

    // Assert that all expected requests were made.
    expect(mock.callHistory.calls()).toHaveLength(3);

    // Cleanup -----------------------------------------------------------------

    mock.hardReset();
  });

  test('synchronize all resources with none being due for synchronization (force=true)', async () => {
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

      await storage.synchronize({ force: true });

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(4);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('synchronize all resources with none being due for synchronization (force=true) and error', async () => {
    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const errors = new Array<Error>();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
        onError: ({ error }) => errors.push(error),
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

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, 403);

      // Assert that `synchronize` resolves.
      await storage.synchronize({ force: true });

      // Assert that the internal `onError` handler was invoked.
      expect(errors).toEqual([expect.any(ObjectNotAccessibleError)]);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(4);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });
});
