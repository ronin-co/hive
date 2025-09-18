import { describe, expect, test } from 'bun:test';
import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { BunDriver } from '@hive/bun-driver';
import { ResourceNotFoundError } from '@hive/sdk/errors';
import { EventEmitter, type EventMap } from '@hive/sdk/events';
import { Selector } from '@hive/sdk/selector';
import { COMPCATED_SQLITE_FIXTURE, SQLITE_FIXTURE } from '@hive/sdk/sqlite';
import { byteStreamToBinary } from '@hive/streams';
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

describe('S3Storage', () => {
  test('getContents(Database (cached))', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        dir,
        s3: MOCK_S3_STORAGE,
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

      await storage.start({ driver, events });

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await storage.create(selector);

      // Test ------------------------------------------------------------------

      const { contents, metadata } = await storage.getContents(selector);

      // Assert that `getContents` returns the correct contents.
      // Note: getContents() performs vacuum which compacts the database and may
      // modify internal SQLite metadata.
      const result = await byteStreamToBinary(contents);

      // Should be compacted to 4096 bytes.
      expect(result.length).toEqual(4096);

      // SQLite header should match (first 16 bytes contain format info).
      expect(result.slice(0, 16)).toEqual(COMPCATED_SQLITE_FIXTURE.slice(0, 16));

      // Assert that `getContents` returns the correct metadata.
      expect(metadata).toEqual({
        key: selector.key,
        type: selector.type,
        parent: null,
        size: expect.any(Number),
        indexedAt: expect.any(Date),
        createdAt: expect.any(Date),
        modifiedAt: null,
        scheduledAt: expect.any(Date),
        synchronizedAt: null,
      });

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(4);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      await rm(dir, { recursive: true });

      mock.hardReset();
    }
  });

  test('getContents(Database (remote))', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        dir,
        s3: MOCK_S3_STORAGE,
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

      await storage.start({ driver, events });

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await storage.create(selector);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/metadata.json`, 200);

      await storage.free(selector);

      // Test ------------------------------------------------------------------

      mock.getOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, {
        body: SQLITE_FIXTURE,
      });

      const { contents, metadata } = await storage.getContents(selector);

      // Assert that `getContents` returns the correct contents.
      expect(await byteStreamToBinary(contents)).toEqual(SQLITE_FIXTURE);

      // Assert that `getContents` returns the correct metadata.
      expect(metadata).toEqual({
        key: selector.key,
        type: selector.type,
        parent: null,
        size: expect.any(Number),
        indexedAt: expect.any(Date),
        createdAt: expect.any(Date),
        modifiedAt: null,
        scheduledAt: null,
        synchronizedAt: expect.any(Date),
      });

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(7);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      await rm(dir, { recursive: true });

      mock.hardReset();
    }
  });

  test('getContents(Database (missing))', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        dir,
        s3: MOCK_S3_STORAGE,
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

      await storage.start({ driver, events });

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Test ------------------------------------------------------------------

      // Assert that `getContents` rejects with a `ResourceNotFoundError`.
      expect(storage.getContents(selector)).rejects.toThrow(ResourceNotFoundError);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(4);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      await rm(dir, { recursive: true });

      mock.hardReset();
    }
  });
});
