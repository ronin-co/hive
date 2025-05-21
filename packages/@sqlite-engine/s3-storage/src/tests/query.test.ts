import { describe, expect, test } from 'bun:test';
import { S3Storage } from '@/index';
import { ObjectNotAccessibleError } from '@/lib/client';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { SQLITE_FIXTURE, Selector } from '@sqlite-engine/sdk';
import { sleep } from 'bun';
import mock from 'fetch-mock';
import { ARTIFICAL_DELAY } from '~/tests/utils';

const MOCK_S3_STORAGE = {
  host: 'https://s3.acme.co/state',
  bucket: 'state',
  accessKeyId: crypto.randomUUID(),
  secretAccessKey: crypto.randomUUID(),
};

describe('S3Storage.query()', () => {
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

      // Assert that querying the Resource returns the expected results.
      expect(
        await storage.query<[{ 1: number }]>(selector, {
          statements: ['SELECT 1'],
          transaction: 'DEFERRED',
          raw: false,
        }),
      ).toEqual([{ statement: 'SELECT 1', rows: [{ 1: 1 }] }]);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(3);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('open resource hitting max modifications', async () => {
    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
        maxUnsyncedModifications: 1,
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

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, 200);

      // Assert that querying the Resource returns the expected results.
      expect(
        await storage.query<[{ 1: number }]>(selector, {
          statements: ['CREATE TABLE samples (sample TEXT);'],
          transaction: 'DEFERRED',
          raw: false,
        }),
      ).toEqual([{ statement: 'CREATE TABLE samples (sample TEXT);', rows: [] }]);

      await sleep(ARTIFICAL_DELAY);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(4);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('open resource hitting max modifications and error during synchronization', async () => {
    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const errors = new Array<Error>();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
        maxUnsyncedModifications: 1,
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

      // Test ------------------------------------------------------------------

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, 403);

      // Assert that querying the Resource returns the expected results.
      expect(
        await storage.query<[{ 1: number }]>(selector, {
          statements: ['CREATE TABLE samples (sample TEXT);'],
          transaction: 'DEFERRED',
          raw: false,
        }),
      ).toEqual([{ statement: 'CREATE TABLE samples (sample TEXT);', rows: [] }]);

      await sleep(ARTIFICAL_DELAY);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(4);

      // Assert that the error was thrown.
      expect(errors.shift()).toBeInstanceOf(ObjectNotAccessibleError);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });
});
