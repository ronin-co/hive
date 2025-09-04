import { describe, expect, test } from 'bun:test';
import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { BunDriver } from '@hive/bun-driver';
import { sleep } from 'bun';
import { XMLBuilder } from 'fast-xml-parser';
import mock from 'fetch-mock';
import { S3Storage } from '@/index';
import { ObjectNotAccessibleError, type S3ClientConfig } from '@/s3-client';

const MOCK_S3_STORAGE = {
  host: 'https://s3.acme.co/state',
  bucket: 'state',
  accessKeyId: crypto.randomUUID(),
  secretAccessKey: crypto.randomUUID(),
} satisfies S3ClientConfig;

describe('S3Storage', () => {
  test('start()', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
        dir,
      });

      // Test ------------------------------------------------------------------

      mock.getOnce(`${MOCK_S3_STORAGE.host}/.index.sqlite`, 404);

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

      // Assert `start` resolves the `S3Storage` instance.
      expect(await storage.start()).toBe(storage);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(3);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      await rm(dir, { recursive: true });

      mock.hardReset();
    }
  });

  test('start() (already started)', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
        dir,
      });

      mock.getOnce(`${MOCK_S3_STORAGE.host}/.index.sqlite`, 404);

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

      await storage.start();

      // Test ------------------------------------------------------------------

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

      // Assert `start` resolves the `S3Storage` instance.
      expect(await storage.start()).toBe(storage);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(5);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      await rm(dir, { recursive: true });

      mock.hardReset();
    }
  });

  test('start() (invalid credentials)', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
        dir,
      });

      // Test ------------------------------------------------------------------

      mock.getOnce(`${MOCK_S3_STORAGE.host}/.index.sqlite`, 403);

      // Assert `start` rejects with a `ObjectNotAccessibleError`.
      expect(storage.start()).rejects.toThrow(ObjectNotAccessibleError);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(1);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      await rm(dir, { recursive: true });

      mock.hardReset();
    }
  });
});
