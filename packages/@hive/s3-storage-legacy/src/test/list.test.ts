import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@hive/bun-driver';
import { MemoryStorage } from '@hive/memory-storage';
import { ResourceNotFoundError } from '@hive/sdk/errors';
import { Selector } from '@hive/sdk/selector';
import { SQLITE_FIXTURE } from '@hive/sdk/sqlite';
import { sleep } from 'bun';
import { XMLBuilder } from 'fast-xml-parser';
import mock from 'fetch-mock';
import { S3Storage } from '@/index';

const MOCK_S3_STORAGE = {
  host: 'https://s3.acme.co/state',
  bucket: 'state',
  accessKeyId: crypto.randomUUID(),
  secretAccessKey: crypto.randomUUID(),
};

describe('S3Storage', () => {
  test('list({ parent: null })', async () => {
    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
        cache: ({ driver }) => new MemoryStorage({ driver }),
      });

      mock.headOnce(MOCK_S3_STORAGE.host, 200);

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

      // Assert that `list` resolves no Resources.
      expect(await storage.list({ parent: null })).toEqual([]);

      // Create a new Namespace.
      const namespace = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${namespace.path}/metadata.json`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${namespace.path}/metadata.json`, 200);

      await storage.create(namespace);

      // Create a new Database.
      const database = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${database.path}/db.sqlite`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${database.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${database.path}/metadata.json`, 200);

      await storage.create(database);

      mock.getOnce(
        `${MOCK_S3_STORAGE.host}?list-type=2&prefix=namespaces%2F&delimiter=%2F`,
        {
          body: new XMLBuilder().build({
            ListBucketResult: {
              Name: MOCK_S3_STORAGE.bucket,
              Prefix: 'namespaces/',
              KeyCount: 1,
              IsTruncated: false,
              Contents: {
                Key: `${namespace.path}`,
                Generation: Date.now(),
                MetaGeneration: 1,
                LastModified: new Date().toISOString(),
                ETag: '"1094b9d9d14d2e8d4ce01cfabb82b645"',
                Size: SQLITE_FIXTURE.length,
              },
            },
          }),
        },
      );

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${namespace.path}/metadata.json`, 200);

      mock.getOnce(
        `${MOCK_S3_STORAGE.host}?list-type=2&prefix=databases%2F&delimiter=%2F`,
        {
          body: new XMLBuilder().build({
            ListBucketResult: {
              Name: MOCK_S3_STORAGE.bucket,
              Prefix: 'databases/',
              KeyCount: 1,
              IsTruncated: false,
              Contents: {
                Key: `${database.path}`,
                Generation: Date.now(),
                MetaGeneration: 1,
                LastModified: new Date().toISOString(),
                ETag: '"1094b9d9d14d2e8d4ce01cfabb82b645"',
                Size: SQLITE_FIXTURE.length,
              },
            },
          }),
        },
      );

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${database.path}/db.sqlite`, 200);

      // Assert that `list` resolves the expected Resources.
      expect(await storage.list({ parent: null })).toEqual([
        expect.any(Selector),
        expect.any(Selector),
      ]);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(12);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });

  test('list({ parent: Database })', async () => {
    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
        cache: ({ driver }) => new MemoryStorage({ driver }),
      });

      mock.headOnce(MOCK_S3_STORAGE.host, 200);

      await storage.start();

      // Test ------------------------------------------------------------------

      const parent = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${parent.path}/db.sqlite`, 200);

      mock.getOnce(
        `${MOCK_S3_STORAGE.host}?list-type=2&prefix=${encodeURIComponent(parent.path)}%2Fsnapshots%2F&delimiter=%2F`,
        {
          body: new XMLBuilder().build({
            ListBucketResult: {
              Name: MOCK_S3_STORAGE.bucket,
              Prefix: 'snapshots/',
              KeyCount: 0,
              IsTruncated: false,
            },
          }),
        },
      );

      mock.getOnce(
        `${MOCK_S3_STORAGE.host}?list-type=2&prefix=${encodeURIComponent(parent.path)}%2Fbranches%2F&delimiter=%2F`,
        {
          body: new XMLBuilder().build({
            ListBucketResult: {
              Name: MOCK_S3_STORAGE.bucket,
              Prefix: 'branches/',
              KeyCount: 0,
              IsTruncated: false,
            },
          }),
        },
      );

      // Assert that `list` resolves no Resources.
      expect(await storage.list({ parent })).toEqual([]);

      // Create a new Snapshot.
      const snapshot = new Selector({
        type: 'snapshot',
        id: crypto.randomUUID(),
        parent,
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${parent.path}/db.sqlite`, 200);

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${snapshot.path}/db.sqlite`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${snapshot.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${snapshot.path}/metadata.json`, 200);

      await storage.create(snapshot);

      // Create a new Branch.
      const branch = new Selector({
        type: 'branch',
        id: crypto.randomUUID(),
        parent,
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${parent.path}/db.sqlite`, 200);

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${branch.path}/db.sqlite`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${branch.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${branch.path}/metadata.json`, 200);

      await storage.create(branch);

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${parent.path}/db.sqlite`, 200);

      mock.getOnce(
        `${MOCK_S3_STORAGE.host}?list-type=2&prefix=${encodeURIComponent(parent.path)}%2Fsnapshots%2F&delimiter=%2F`,
        {
          body: new XMLBuilder().build({
            ListBucketResult: {
              Name: MOCK_S3_STORAGE.bucket,
              Prefix: 'snapshots/',
              KeyCount: 1,
              IsTruncated: false,
              Contents: {
                Key: `${snapshot.path}`,
                Generation: Date.now(),
                MetaGeneration: 1,
                LastModified: new Date().toISOString(),
                ETag: '"1094b9d9d14d2e8d4ce01cfabb82b645"',
                Size: SQLITE_FIXTURE.length,
              },
            },
          }),
        },
      );

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${snapshot.path}/db.sqlite`, 200);

      mock.getOnce(
        `${MOCK_S3_STORAGE.host}?list-type=2&prefix=${encodeURIComponent(parent.path)}%2Fbranches%2F&delimiter=%2F`,
        {
          body: new XMLBuilder().build({
            ListBucketResult: {
              Name: MOCK_S3_STORAGE.bucket,
              Prefix: 'branches/',
              KeyCount: 1,
              IsTruncated: false,
              Contents: {
                Key: `${branch.path}`,
                Generation: Date.now(),
                MetaGeneration: 1,
                LastModified: new Date().toISOString(),
                ETag: '"1094b9d9d14d2e8d4ce01cfabb82b645"',
                Size: SQLITE_FIXTURE.length,
              },
            },
          }),
        },
      );

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${branch.path}/db.sqlite`, 200);

      // Assert that `list` resolves the expected Resources.
      expect(await storage.list({ parent })).toEqual([
        expect.any(Selector),
        expect.any(Selector),
      ]);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(17);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });

  test('list({ parent: Database (cached)})', async () => {
    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
        cache: ({ driver }) => new MemoryStorage({ driver }),
      });

      mock.headOnce(MOCK_S3_STORAGE.host, 200);

      await storage.start();

      // Test ------------------------------------------------------------------

      const parent = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${parent.path}/db.sqlite`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${parent.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${parent.path}/metadata.json`, 200);

      await storage.create(parent, {
        contents: SQLITE_FIXTURE,
        metadata: null,
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${parent.path}/db.sqlite`, 200);

      mock.getOnce(
        `${MOCK_S3_STORAGE.host}?list-type=2&prefix=${encodeURIComponent(parent.path)}%2Fsnapshots%2F&delimiter=%2F`,
        {
          body: new XMLBuilder().build({
            ListBucketResult: {
              Name: MOCK_S3_STORAGE.bucket,
              Prefix: 'snapshots/',
              KeyCount: 0,
              IsTruncated: false,
            },
          }),
        },
      );

      mock.getOnce(
        `${MOCK_S3_STORAGE.host}?list-type=2&prefix=${encodeURIComponent(parent.path)}%2Fbranches%2F&delimiter=%2F`,
        {
          body: new XMLBuilder().build({
            ListBucketResult: {
              Name: MOCK_S3_STORAGE.bucket,
              Prefix: 'branches/',
              KeyCount: 0,
              IsTruncated: false,
            },
          }),
        },
      );

      // Assert that `list` resolves no Resources.
      expect(await storage.list({ parent })).toEqual([]);

      // Create a new Snapshot.
      const snapshot = new Selector({
        type: 'snapshot',
        id: crypto.randomUUID(),
        parent,
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${parent.path}/db.sqlite`, 200);

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${snapshot.path}/db.sqlite`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${snapshot.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${snapshot.path}/metadata.json`, 200);

      await storage.create(snapshot);

      // Create a new Branch.
      const branch = new Selector({
        type: 'branch',
        id: crypto.randomUUID(),
        parent,
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${parent.path}/db.sqlite`, 200);

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${branch.path}/db.sqlite`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${branch.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${branch.path}/metadata.json`, 200);

      await storage.create(branch);

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${parent.path}/db.sqlite`, 200);

      mock.getOnce(
        `${MOCK_S3_STORAGE.host}?list-type=2&prefix=${encodeURIComponent(parent.path)}%2Fsnapshots%2F&delimiter=%2F`,
        {
          body: new XMLBuilder().build({
            ListBucketResult: {
              Name: MOCK_S3_STORAGE.bucket,
              Prefix: 'snapshots/',
              KeyCount: 1,
              IsTruncated: false,
              Contents: {
                Key: `${snapshot.path}`,
                Generation: Date.now(),
                MetaGeneration: 1,
                LastModified: new Date().toISOString(),
                ETag: '"1094b9d9d14d2e8d4ce01cfabb82b645"',
                Size: SQLITE_FIXTURE.length,
              },
            },
          }),
        },
      );

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${snapshot.path}/db.sqlite`, 200);

      mock.getOnce(
        `${MOCK_S3_STORAGE.host}?list-type=2&prefix=${encodeURIComponent(parent.path)}%2Fbranches%2F&delimiter=%2F`,
        {
          body: new XMLBuilder().build({
            ListBucketResult: {
              Name: MOCK_S3_STORAGE.bucket,
              Prefix: 'branches/',
              KeyCount: 1,
              IsTruncated: false,
              Contents: {
                Key: `${branch.path}`,
                Generation: Date.now(),
                MetaGeneration: 1,
                LastModified: new Date().toISOString(),
                ETag: '"1094b9d9d14d2e8d4ce01cfabb82b645"',
                Size: SQLITE_FIXTURE.length,
              },
            },
          }),
        },
      );

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${branch.path}/db.sqlite`, 200);

      // Assert that `list` resolves the expected Resources.
      expect(await storage.list({ parent })).toEqual([
        expect.any(Selector),
        expect.any(Selector),
      ]);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(20);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });

  test('list({ parent: Database (non-existing)})', async () => {
    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
        cache: ({ driver }) => new MemoryStorage({ driver }),
      });

      mock.headOnce(MOCK_S3_STORAGE.host, 200);

      await storage.start();

      // Test ------------------------------------------------------------------

      const parent = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${parent.path}/db.sqlite`, 404);

      // Assert that `list` rejects with a `ResourceNotFoundError`.
      expect(storage.list({ parent })).rejects.toThrow(ResourceNotFoundError);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(2);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });

  test('list({ parent: Namespace })', async () => {
    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
        cache: ({ driver }) => new MemoryStorage({ driver }),
      });

      mock.headOnce(MOCK_S3_STORAGE.host, 200);

      await storage.start();

      // Test ------------------------------------------------------------------

      const parent = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${parent.path}/metadata.json`, 200);

      mock.getOnce(
        `${MOCK_S3_STORAGE.host}?list-type=2&prefix=${encodeURIComponent(parent.path)}%2Fnamespaces%2F&delimiter=%2F`,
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
        `${MOCK_S3_STORAGE.host}?list-type=2&prefix=${encodeURIComponent(parent.path)}%2Fdatabases%2F&delimiter=%2F`,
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

      // Assert that `list` resolves no Resources.
      expect(await storage.list({ parent })).toEqual([]);

      // Create a new Namespace.
      const namespace = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
        parent,
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${parent.path}/metadata.json`, 200);

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${namespace.path}/metadata.json`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${namespace.path}/metadata.json`, 200);

      await storage.create(namespace);

      // Create a new Database.
      const database = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
        parent,
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${parent.path}/metadata.json`, 200);

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${database.path}/db.sqlite`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${database.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${database.path}/metadata.json`, 200);

      await storage.create(database);

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${parent.path}/metadata.json`, 200);

      mock.getOnce(
        `${MOCK_S3_STORAGE.host}?list-type=2&prefix=${encodeURIComponent(parent.path)}%2Fnamespaces%2F&delimiter=%2F`,
        {
          body: new XMLBuilder().build({
            ListBucketResult: {
              Name: MOCK_S3_STORAGE.bucket,
              Prefix: 'namespaces/',
              KeyCount: 1,
              IsTruncated: false,
              Contents: {
                Key: `${namespace.path}`,
                Generation: Date.now(),
                MetaGeneration: 1,
                LastModified: new Date().toISOString(),
                ETag: '"1094b9d9d14d2e8d4ce01cfabb82b645"',
                Size: SQLITE_FIXTURE.length,
              },
            },
          }),
        },
      );

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${namespace.path}/metadata.json`, 200);

      mock.getOnce(
        `${MOCK_S3_STORAGE.host}?list-type=2&prefix=${encodeURIComponent(parent.path)}%2Fdatabases%2F&delimiter=%2F`,
        {
          body: new XMLBuilder().build({
            ListBucketResult: {
              Name: MOCK_S3_STORAGE.bucket,
              Prefix: 'databases/',
              KeyCount: 1,
              IsTruncated: false,
              Contents: {
                Key: `${database.path}`,
                Generation: Date.now(),
                MetaGeneration: 1,
                LastModified: new Date().toISOString(),
                ETag: '"1094b9d9d14d2e8d4ce01cfabb82b645"',
                Size: SQLITE_FIXTURE.length,
              },
            },
          }),
        },
      );

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${database.path}/db.sqlite`, 200);

      // Assert that `list` resolves the expected Resources.
      expect(await storage.list({ parent })).toEqual([
        expect.any(Selector),
        expect.any(Selector),
      ]);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(16);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });

  test('list({ parent: Namespace (cached)})', async () => {
    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
        cache: ({ driver }) => new MemoryStorage({ driver }),
      });

      mock.headOnce(MOCK_S3_STORAGE.host, 200);

      await storage.start();

      // Test ------------------------------------------------------------------

      const parent = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${parent.path}/metadata.json`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${parent.path}/metadata.json`, 200);

      await storage.create(parent);

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${parent.path}/metadata.json`, 200);

      mock.getOnce(
        `${MOCK_S3_STORAGE.host}?list-type=2&prefix=${encodeURIComponent(parent.path)}%2Fnamespaces%2F&delimiter=%2F`,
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
        `${MOCK_S3_STORAGE.host}?list-type=2&prefix=${encodeURIComponent(parent.path)}%2Fdatabases%2F&delimiter=%2F`,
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

      // Assert that `list` resolves no Resources.
      expect(await storage.list({ parent })).toEqual([]);

      // Create a new Namespace.
      const namespace = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
        parent,
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${parent.path}/metadata.json`, 200);

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${namespace.path}/metadata.json`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${namespace.path}/metadata.json`, 200);

      await storage.create(namespace);

      // Create a new Database.
      const database = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
        parent,
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${parent.path}/metadata.json`, 200);

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${database.path}/db.sqlite`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${database.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${database.path}/metadata.json`, 200);

      await storage.create(database);

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${parent.path}/metadata.json`, 200);

      mock.getOnce(
        `${MOCK_S3_STORAGE.host}?list-type=2&prefix=${encodeURIComponent(parent.path)}%2Fnamespaces%2F&delimiter=%2F`,
        {
          body: new XMLBuilder().build({
            ListBucketResult: {
              Name: MOCK_S3_STORAGE.bucket,
              Prefix: 'namespaces/',
              KeyCount: 1,
              IsTruncated: false,
              Contents: {
                Key: `${namespace.path}`,
                Generation: Date.now(),
                MetaGeneration: 1,
                LastModified: new Date().toISOString(),
                ETag: '"1094b9d9d14d2e8d4ce01cfabb82b645"',
                Size: SQLITE_FIXTURE.length,
              },
            },
          }),
        },
      );

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${namespace.path}/metadata.json`, 200);

      mock.getOnce(
        `${MOCK_S3_STORAGE.host}?list-type=2&prefix=${encodeURIComponent(parent.path)}%2Fdatabases%2F&delimiter=%2F`,
        {
          body: new XMLBuilder().build({
            ListBucketResult: {
              Name: MOCK_S3_STORAGE.bucket,
              Prefix: 'databases/',
              KeyCount: 1,
              IsTruncated: false,
              Contents: {
                Key: `${database.path}`,
                Generation: Date.now(),
                MetaGeneration: 1,
                LastModified: new Date().toISOString(),
                ETag: '"1094b9d9d14d2e8d4ce01cfabb82b645"',
                Size: SQLITE_FIXTURE.length,
              },
            },
          }),
        },
      );

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${database.path}/db.sqlite`, 200);

      // Assert that `list` resolves the expected Resources.
      expect(await storage.list({ parent })).toEqual([
        expect.any(Selector),
        expect.any(Selector),
      ]);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(18);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });

  test('list({ parent: Namespace (non-existing)})', async () => {
    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
        cache: ({ driver }) => new MemoryStorage({ driver }),
      });

      mock.headOnce(MOCK_S3_STORAGE.host, 200);

      await storage.start();

      // Test ------------------------------------------------------------------

      const parent = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${parent.path}/metadata.json`, 404);

      // Assert that `list` rejects with a `ResourceNotFoundError`.
      expect(storage.list({ parent })).rejects.toThrow(ResourceNotFoundError);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(2);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });
});
