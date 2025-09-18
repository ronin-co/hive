import { describe, expect, test } from 'bun:test';
import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { BunDriver } from '@hive/bun-driver';
import { ResourceNotFoundError } from '@hive/sdk/errors';
import { EventEmitter, type EventMap } from '@hive/sdk/events';
import { Selector } from '@hive/sdk/selector';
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
  test('list({ parent: null })', async () => {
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

      // Test ------------------------------------------------------------------

      // Assert that `list` resolves no Resources.
      expect(await storage.list({ parent: null })).toEqual([]);

      // Create a new Namespace.
      const namespace = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      await storage.create(namespace);

      // Create a new Database.
      const database = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await storage.create(database);

      // Assert that `list` resolves the expected Resources.
      expect(await storage.list({ parent: null })).toEqual([
        {
          key: namespace.key,
          type: namespace.type,
          parent: null,
          indexedAt: expect.any(Date),
          createdAt: expect.any(Date),
          modifiedAt: null,
          scheduledAt: expect.any(Date),
          synchronizedAt: null,
        },
        {
          key: database.key,
          type: database.type,
          parent: null,
          size: expect.any(Number),
          indexedAt: expect.any(Date),
          createdAt: expect.any(Date),
          modifiedAt: null,
          scheduledAt: expect.any(Date),
          synchronizedAt: null,
        },
      ]);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(4);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      await rm(dir, { recursive: true });

      mock.hardReset();
    }
  });

  test('list({ parent: Database })', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const driver = new BunDriver();
      const events = new EventEmitter<EventMap>();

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

      // Test ------------------------------------------------------------------

      const parent = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await storage.create(parent);

      // Assert that `list` resolves no children.
      expect(await storage.list({ parent })).toEqual([]);

      // Create a new Snapshot.
      const snapshot = new Selector({
        type: 'snapshot',
        id: crypto.randomUUID(),
        parent,
      });

      await storage.create(snapshot);

      // Create a new Branch.
      const branch = new Selector({
        type: 'branch',
        id: crypto.randomUUID(),
        parent,
      });

      await storage.create(branch);

      // Assert that `list` resolves the expected children.
      expect(await storage.list({ parent })).toEqual([
        {
          key: snapshot.key,
          type: snapshot.type,
          parent: parent.key,
          size: expect.any(Number),
          indexedAt: expect.any(Date),
          createdAt: expect.any(Date),
          modifiedAt: null,
          scheduledAt: expect.any(Date),
          synchronizedAt: null,
        },
        {
          key: branch.key,
          type: branch.type,
          parent: parent.key,
          size: expect.any(Number),
          indexedAt: expect.any(Date),
          createdAt: expect.any(Date),
          modifiedAt: null,
          scheduledAt: expect.any(Date),
          synchronizedAt: null,
        },
      ]);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(4);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      await rm(dir, { recursive: true });

      mock.hardReset();
    }
  });

  test('list({ parent: Database (missing) })', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const driver = new BunDriver();
      const events = new EventEmitter<EventMap>();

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

      // Test ------------------------------------------------------------------

      const parent = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `list` rejects with a `ResourceNotFoundError`.
      expect(storage.list({ parent })).rejects.toThrow(ResourceNotFoundError);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(4);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      await rm(dir, { recursive: true });

      mock.hardReset();
    }
  });

  test('list({ parent: Namespace })', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const driver = new BunDriver();
      const events = new EventEmitter<EventMap>();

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

      // Test ------------------------------------------------------------------

      const parent = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      await storage.create(parent);

      // Assert that `list` resolves no children.
      expect(await storage.list({ parent })).toEqual([]);

      // Create a new Namespace.
      const namespace = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
        parent,
      });

      await storage.create(namespace);

      // Create a new Database.
      const database = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
        parent,
      });

      await storage.create(database);

      // Assert that `list` resolves the expected children.
      expect(await storage.list({ parent })).toEqual([
        {
          key: namespace.key,
          type: namespace.type,
          parent: parent.key,
          indexedAt: expect.any(Date),
          createdAt: expect.any(Date),
          modifiedAt: null,
          scheduledAt: expect.any(Date),
          synchronizedAt: null,
        },
        {
          key: database.key,
          type: database.type,
          parent: parent.key,
          size: expect.any(Number),
          indexedAt: expect.any(Date),
          createdAt: expect.any(Date),
          modifiedAt: null,
          scheduledAt: expect.any(Date),
          synchronizedAt: null,
        },
      ]);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(4);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      await rm(dir, { recursive: true });

      mock.hardReset();
    }
  });

  test('list({ parent: Namespace (missing) })', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const driver = new BunDriver();
      const events = new EventEmitter<EventMap>();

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

      // Test ------------------------------------------------------------------

      const parent = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      // Assert that `list` rejects with a `ResourceNotFoundError`.
      expect(storage.list({ parent })).rejects.toThrow(ResourceNotFoundError);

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
