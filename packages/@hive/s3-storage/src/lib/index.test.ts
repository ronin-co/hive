import { describe, expect, test } from 'bun:test';
import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { BunDriver } from '@hive/bun-driver';
import { EventEmitter, type EventMap } from '@hive/sdk/events';
import { SQLITE_FIXTURE } from '@hive/sdk/sqlite';
import { byteStreamToBinary } from '@hive/streams';
import { sleep } from 'bun';
import { XMLBuilder } from 'fast-xml-parser';
import mock from 'fetch-mock';
import { S3Storage } from '@/index';
import type { S3ClientConfig } from '@/s3-client';
import { S3_STORAGE_INDEX_ROW_SCHEMA, type S3StorageIndexRow } from '.';

const MOCK_S3_STORAGE = {
  host: 'https://s3.acme.co/state',
  bucket: 'state',
  accessKeyId: crypto.randomUUID(),
  secretAccessKey: crypto.randomUUID(),
} satisfies S3ClientConfig;

describe('S3StorageIndex()', () => {
  test('start() (no previous index)', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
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

      await storage.start({ driver, events });

      // Test ------------------------------------------------------------------

      // @ts-expect-error - Explicitly accessing private property.
      const [{ rows: columns }] = await (storage as S3Storage).index!.connection.query<
        [
          {
            name: keyof S3StorageIndexRow;
            type: string;
          },
        ]
      >({
        mode: 'DEFERRED',
        statements: [{ sql: 'PRAGMA table_info(resources);', params: [], method: 'all' }],
      });

      // Assert that the Index has been populated and matches the expected schema.
      expect(
        columns.map(({ name, type }) => ({
          name,
          type,
        })),
      ).toEqual(
        Object.entries(S3_STORAGE_INDEX_ROW_SCHEMA).map(([name, type]) => ({
          name: name as keyof S3StorageIndexRow,
          type,
        })),
      );

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(4);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      await rm(dir, { recursive: true });

      mock.hardReset();
    }
  });

  test('start() (empty index database)', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        dir,
        s3: MOCK_S3_STORAGE,
        handover: true,
      });

      mock.getOnce(`${MOCK_S3_STORAGE.host}/index.sqlite`, {
        body: SQLITE_FIXTURE,
      });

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

      // Test ------------------------------------------------------------------

      // @ts-expect-error - Explicitly accessing private property.
      const [{ rows: columns }] = await (storage as S3Storage).index!.connection.query<
        [
          {
            name: keyof S3StorageIndexRow;
            type: string;
          },
        ]
      >({
        mode: 'DEFERRED',
        statements: [{ sql: 'PRAGMA table_info(resources);', params: [], method: 'all' }],
      });

      // Assert that the Index has been populated and matches the expected schema.
      expect(
        columns.map(({ name, type }) => ({
          name,
          type,
        })),
      ).toEqual(
        Object.entries(S3_STORAGE_INDEX_ROW_SCHEMA).map(([name, type]) => ({
          name: name as keyof S3StorageIndexRow,
          type,
        })),
      );

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(4);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      await rm(dir, { recursive: true });

      mock.hardReset();
    }
  });

  test('start() (invalid schema with additional columns)', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    try {
      // Setup -----------------------------------------------------------------

      // Create a new Index database with an invalid schema for the `resources` table.
      const tmpDb = await new BunDriver().open(':memory:');

      await tmpDb.query({
        mode: 'DEFERRED',
        statements: [
          {
            sql: 'CREATE TABLE resources (id TEXT, some_random_column TEXT);',
            params: [],
            method: 'all',
          },
        ],
      });

      const contents = await tmpDb.getContents().then(byteStreamToBinary);

      mock.mockGlobal();

      const storage = new S3Storage({
        dir,
        s3: MOCK_S3_STORAGE,
        handover: true,
      });

      mock.getOnce(`${MOCK_S3_STORAGE.host}/index.sqlite`, {
        body: contents,
      });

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

      // Test ------------------------------------------------------------------

      // @ts-expect-error - Explicitly accessing private property.
      const [{ rows: columns }] = await (storage as S3Storage).index!.connection.query<
        [
          {
            name: keyof S3StorageIndexRow;
            type: string;
          },
        ]
      >({
        mode: 'DEFERRED',
        statements: [{ sql: 'PRAGMA table_info(resources);', params: [], method: 'all' }],
      });

      // Assert that the Index has been populated and matches the expected schema.
      expect(
        columns.map(({ name, type }) => ({
          name,
          type,
        })),
      ).toEqual(
        Object.entries(S3_STORAGE_INDEX_ROW_SCHEMA).map(([name, type]) => ({
          name: name as keyof S3StorageIndexRow,
          type,
        })),
      );

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(4);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      await rm(dir, { recursive: true });

      mock.hardReset();
    }
  });

  test('start() (invalid schema with missing columns)', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    try {
      // Setup -----------------------------------------------------------------

      // Create a new Index database with an invalid schema for the `resources` table.
      const tmpDb = await new BunDriver().open(':memory:');

      await tmpDb.query({
        mode: 'DEFERRED',
        statements: [
          {
            sql: 'CREATE TABLE resources (id TEXT);',
            params: [],
            method: 'all',
          },
        ],
      });

      const contents = await tmpDb.getContents().then(byteStreamToBinary);

      mock.mockGlobal();

      const storage = new S3Storage({
        dir,
        s3: MOCK_S3_STORAGE,
        handover: true,
      });

      mock.getOnce(`${MOCK_S3_STORAGE.host}/index.sqlite`, {
        body: contents,
      });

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

      // Test ------------------------------------------------------------------

      // @ts-expect-error - Explicitly accessing private property.
      const [{ rows: columns }] = await (storage as S3Storage).index!.connection.query<
        [
          {
            name: keyof S3StorageIndexRow;
            type: string;
          },
        ]
      >({
        mode: 'DEFERRED',
        statements: [{ sql: 'PRAGMA table_info(resources);', params: [], method: 'all' }],
      });

      // Assert that the Index has been populated and matches the expected schema.
      expect(
        columns.map(({ name, type }) => ({
          name,
          type,
        })),
      ).toEqual(
        Object.entries(S3_STORAGE_INDEX_ROW_SCHEMA).map(([name, type]) => ({
          name: name as keyof S3StorageIndexRow,
          type,
        })),
      );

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
