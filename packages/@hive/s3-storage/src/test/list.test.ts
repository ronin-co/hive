import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@hive/bun-driver';
import { ResourceNotFoundError } from '@hive/sdk/errors';
import { Selector } from '@hive/sdk/selector';
import { sleep } from 'bun';
import { XMLBuilder } from 'fast-xml-parser';
import mock from 'fetch-mock';
import { S3Storage } from '@/index';
import type { S3ClientConfig } from '@/s3-client';
import { resolve } from 'node:path';
import { rm } from 'node:fs/promises';

const MOCK_S3_STORAGE = {
  host: 'https://s3.acme.co/state',
  bucket: 'state',
  accessKeyId: crypto.randomUUID(),
  secretAccessKey: crypto.randomUUID(),
} satisfies S3ClientConfig;

describe('S3Storage', () => {
  test('list({ parent: null })', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
        dir,
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/.index.sqlite`, 200);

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

      // Assert that `list` resolves no Resources.
      expect(await storage.list({ parent: null })).toEqual([]);

      // Create a new Namespace.
      const namespace = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${namespace.path}/metadata.json`, 200);

      await storage.create(namespace);

      // Create a new Database.
      const database = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${database.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${database.path}/metadata.json`, 200);

      await storage.create(database);

      // Assert that `list` resolves the expected Resources.
      expect(await storage.list({ parent: null })).toEqual([
        expect.any(Selector),
        expect.any(Selector),
      ]);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(6);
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

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
        dir,
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/.index.sqlite`, 200);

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

      const parent = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${parent.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${parent.path}/metadata.json`, 200);

      await storage.create(parent);

      // Assert that `list` resolves no children.
      expect(await storage.list({ parent })).toEqual([]);

      // Create a new Snapshot.
      const snapshot = new Selector({
        type: 'snapshot',
        id: crypto.randomUUID(),
        parent,
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${snapshot.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${snapshot.path}/metadata.json`, 200);

      await storage.create(snapshot);

      // Create a new Branch.
      const branch = new Selector({
        type: 'branch',
        id: crypto.randomUUID(),
        parent,
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${branch.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${branch.path}/metadata.json`, 200);

      await storage.create(branch);

      // Assert that `list` resolves the expected children.
      expect(await storage.list({ parent })).toEqual([
        expect.any(Selector),
        expect.any(Selector),
      ]);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(9);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      await rm(dir, { recursive: true });

      mock.hardReset();
    }
  });

  test('list({ parent: Database (non-existing) })', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
        dir,
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/.index.sqlite`, 200);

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

      const parent = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `list` rejects with a `ResourceNotFoundError`.
      expect(storage.list({ parent })).rejects.toThrow(ResourceNotFoundError);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(3);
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

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
        dir,
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/.index.sqlite`, 200);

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

      const parent = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${parent.path}/metadata.json`, 200);

      await storage.create(parent);

      // Assert that `list` resolves no children.
      expect(await storage.list({ parent })).toEqual([]);

      // Create a new Namespace.
      const namespace = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
        parent,
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${namespace.path}/metadata.json`, 200);

      await storage.create(namespace);

      // Create a new Database.
      const database = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
        parent,
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${database.path}/metadata.json`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${database.path}/db.sqlite`, 200);

      await storage.create(database);

      // Assert that `list` resolves the expected children.
      expect(await storage.list({ parent })).toEqual([
        expect.any(Selector),
        expect.any(Selector),
      ]);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(7);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      await rm(dir, { recursive: true });

      mock.hardReset();
    }
  });

  test('list({ parent: Namespace (non-existing)})', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
        dir,
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/.index.sqlite`, 200);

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

      const parent = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      // Assert that `list` rejects with a `ResourceNotFoundError`.
      expect(storage.list({ parent })).rejects.toThrow(ResourceNotFoundError);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(3);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      await rm(dir, { recursive: true });

      mock.hardReset();
    }
  });
});
