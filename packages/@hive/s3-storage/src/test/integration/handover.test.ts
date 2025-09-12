import { describe, expect, test } from 'bun:test';
import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { BunDriver } from '@hive/bun-driver';
import { Selector } from '@hive/sdk/selector';
import { SQLITE_FIXTURE } from '@hive/sdk/sqlite';
import { sleep } from 'bun';
import { XMLBuilder } from 'fast-xml-parser';
import mock from 'fetch-mock';
import { S3Storage } from '@/index';
import type { S3ClientConfig } from '@/s3-client';

const MOCK_S3_STORAGE = {
  host: 'https://s3.acme.co/state',
  bucket: 'state',
  accessKeyId: crypto.randomUUID(),
  secretAccessKey: crypto.randomUUID(),
} satisfies S3ClientConfig;

describe('S3Storage({ handover: true })', () => {
  test('start() (no previous resources to synchronize)', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
        dir,
        handover: true,
      });

      mock.getOnce(`${MOCK_S3_STORAGE.host}/index.sqlite`, 404);

      mock.getOnce(
        `${MOCK_S3_STORAGE.host}?list-type=2&prefix=namespaces%2F&delimiter=%2F`,
        {
          body: new XMLBuilder().build({
            ListBucketResult: {
              Name: MOCK_S3_STORAGE.bucket,
              Prefix: 'namespaces/',
              KeyCount: 0,
              IsTruncated: false,
            },
          }),
        },
      );

      mock.getOnce(
        `${MOCK_S3_STORAGE.host}?list-type=2&prefix=databases%2F&delimiter=%2F`,
        {
          body: new XMLBuilder().build({
            ListBucketResult: {
              Name: MOCK_S3_STORAGE.bucket,
              Prefix: 'databases/',
              KeyCount: 0,
              IsTruncated: false,
            },
          }),
        },
      );

      mock.putOnce(`${MOCK_S3_STORAGE.host}/index.sqlite`, 200);

      await storage.start();

      const resource = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await storage.create(resource, {
        contents: SQLITE_FIXTURE,
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/metadata.json`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/index.sqlite`, 200);

      await storage.stop();

      // Test ------------------------------------------------------------------

      const newStorage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
        dir,
        handover: true,
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/index.sqlite`, 200);

      await newStorage.start();

      // Ensure that the Resource was not scheduled for synchronization.
      // @ts-expect-error - Explicitly accessing private property.
      expect(newStorage.scheduled.has(resource.key)).toBe(false);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(8);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      await rm(dir, { recursive: true });

      mock.hardReset();
    }
  });

  test('start() (with previous resources to synchronize)', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
        dir,
        handover: true,
      });

      mock.getOnce(`${MOCK_S3_STORAGE.host}/index.sqlite`, 404);

      mock.getOnce(
        `${MOCK_S3_STORAGE.host}?list-type=2&prefix=namespaces%2F&delimiter=%2F`,
        {
          body: new XMLBuilder().build({
            ListBucketResult: {
              Name: MOCK_S3_STORAGE.bucket,
              Prefix: 'namespaces/',
              KeyCount: 0,
              IsTruncated: false,
            },
          }),
        },
      );

      mock.getOnce(
        `${MOCK_S3_STORAGE.host}?list-type=2&prefix=databases%2F&delimiter=%2F`,
        {
          body: new XMLBuilder().build({
            ListBucketResult: {
              Name: MOCK_S3_STORAGE.bucket,
              Prefix: 'databases/',
              KeyCount: 0,
              IsTruncated: false,
            },
          }),
        },
      );

      mock.putOnce(`${MOCK_S3_STORAGE.host}/index.sqlite`, 200);

      await storage.start();

      const resource = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await storage.create(resource, {
        contents: SQLITE_FIXTURE,
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/metadata.json`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/index.sqlite`, 200);

      await storage.stop();

      // Modify the `index.sqlite` file on disk to schedule the Resource for synchronization.
      new BunDriver().start().then((driver) => {
        driver.open(resolve(dir, 'index.sqlite')).then((db) => {
          db.query({
            statements: [
              {
                sql: 'UPDATE resources SET scheduled_at = ? WHERE key = ?;',
                params: [Date.now(), resource.key],
                method: 'all',
              },
            ],
            mode: 'DEFERRED',
          });
        });
      });

      // Test ------------------------------------------------------------------

      const newStorage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
        dir,
        handover: true,
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/index.sqlite`, 200);

      await newStorage.start();

      // Ensure that the Resource was scheduled for synchronization.
      // @ts-expect-error - Explicitly accessing private property.
      expect(newStorage.scheduled.has(resource.key)).toBe(true);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(8);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      await rm(dir, { recursive: true });

      mock.hardReset();
    }
  });

  test.only('start() (with resource from previous instance)', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
        dir,
        handover: true,
      });

      mock.getOnce(`${MOCK_S3_STORAGE.host}/index.sqlite`, 404);

      mock.getOnce(
        `${MOCK_S3_STORAGE.host}?list-type=2&prefix=namespaces%2F&delimiter=%2F`,
        {
          body: new XMLBuilder().build({
            ListBucketResult: {
              Name: MOCK_S3_STORAGE.bucket,
              Prefix: 'namespaces/',
              KeyCount: 0,
              IsTruncated: false,
            },
          }),
        },
      );

      mock.getOnce(
        `${MOCK_S3_STORAGE.host}?list-type=2&prefix=databases%2F&delimiter=%2F`,
        {
          body: new XMLBuilder().build({
            ListBucketResult: {
              Name: MOCK_S3_STORAGE.bucket,
              Prefix: 'databases/',
              KeyCount: 0,
              IsTruncated: false,
            },
          }),
        },
      );

      mock.putOnce(`${MOCK_S3_STORAGE.host}/index.sqlite`, 200);

      await storage.start();

      const resource = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await storage.create(resource, {
        contents: SQLITE_FIXTURE,
      });

      // Perform a write on the Resource.
      await storage.query(resource, {
        mode: 'DEFERRED',
        statements: [
          {
            sql: 'CREATE TABLE samples (sample TEXT);',
            params: [],
            method: 'all',
          },
        ],
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/metadata.json`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/index.sqlite`, 200);

      await storage.stop();

      // Test ------------------------------------------------------------------

      const newStorage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
        dir,
        handover: true,
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/index.sqlite`, 200);

      await newStorage.start();

      // Ensure that the Resource was not yet scheduled for synchronization.
      // @ts-expect-error - Explicitly accessing private property.
      expect(newStorage.scheduled.has(resource.key)).toBe(false);

      // Insert a record into the Resource.
      await newStorage.query(resource, {
        mode: 'DEFERRED',
        statements: [
          {
            sql: 'INSERT INTO samples (sample) VALUES (?);',
            params: [crypto.randomUUID()],
            method: 'all',
          },
        ],
      });

      // Ensure that the Resource was scheduled for synchronization.
      // @ts-expect-error - Explicitly accessing private property.
      expect(newStorage.scheduled.has(resource.key)).toBe(true);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(8);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      await rm(dir, { recursive: true });

      mock.hardReset();
    }
  });
});
