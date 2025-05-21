import { describe, test, expect } from 'bun:test';
import { S3Storage } from '@/index';
import { BunDriver } from '@sqlite-engine/bun-driver';
import mock from 'fetch-mock';
import { Selector, SQLITE_FIXTURE } from '@sqlite-engine/sdk';
import { XMLBuilder } from 'fast-xml-parser';

const MOCK_S3_STORAGE = {
  host: 'https://s3.acme.co/state',
  bucket: 'state',
  accessKeyId: crypto.randomUUID(),
  secretAccessKey: crypto.randomUUID(),
};

describe('S3Storage.list()', () => {
  test('with no resources', async () => {
    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
      });

      mock.headOnce(MOCK_S3_STORAGE.host, 200);

      await storage.start();

      // Test ------------------------------------------------------------------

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

      mock.getOnce(
        `${MOCK_S3_STORAGE.host}?list-type=2&prefix=snapshots%2F&delimiter=%2F`,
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
        `${MOCK_S3_STORAGE.host}?list-type=2&prefix=branches%2F&delimiter=%2F`,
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

      // Assert that `storage.list()` returns no Resources.
      expect(await storage.list()).toEqual([]);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(4);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('with top-level resources', async () => {
    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
      });

      mock.headOnce(MOCK_S3_STORAGE.host, 200);

      await storage.start();

      // Test ------------------------------------------------------------------

      const database = new Selector({ type: 'database', id: crypto.randomUUID() });
      const snapshot = new Selector({ type: 'snapshot', id: crypto.randomUUID() });
      const branch = new Selector({ type: 'branch', id: crypto.randomUUID() });

      mock.getOnce(
        `${MOCK_S3_STORAGE.host}?list-type=2&prefix=databases%2F&delimiter=%2F`,
        {
          body: new XMLBuilder().build({
            ListBucketResult: {
              Name: 'bucket',
              Prefix: '',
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

      mock.getOnce(
        `${MOCK_S3_STORAGE.host}?list-type=2&prefix=snapshots%2F&delimiter=%2F`,
        {
          body: new XMLBuilder().build({
            ListBucketResult: {
              Name: 'bucket',
              Prefix: '',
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
        `${MOCK_S3_STORAGE.host}?list-type=2&prefix=branches%2F&delimiter=%2F`,
        {
          body: new XMLBuilder().build({
            ListBucketResult: {
              Name: 'bucket',
              Prefix: '',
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

      const resources = await storage.list().then((res) => res.map(({ key }) => key));

      // Assert that `storage.list()` returns the expected Resources.
      expect(resources).toContain(database.key);
      expect(resources).toContain(snapshot.key);
      expect(resources).toContain(branch.key);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(7);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('with nested resources', async () => {
    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
      });

      mock.headOnce(MOCK_S3_STORAGE.host, 200);

      await storage.start();

      // Test ------------------------------------------------------------------

      const database = new Selector({ type: 'database', id: crypto.randomUUID() });

      const nestedDatabase = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
        parent: database,
      });

      const nestedSnapshot = new Selector({
        type: 'snapshot',
        id: crypto.randomUUID(),
        parent: database,
      });

      const nestedBranch = new Selector({
        type: 'branch',
        id: crypto.randomUUID(),
        parent: database,
      });

      // List all top-level Resources.
      mock.getOnce(
        `${MOCK_S3_STORAGE.host}?list-type=2&prefix=databases%2F&delimiter=%2F`,
        {
          body: new XMLBuilder().build({
            ListBucketResult: {
              Name: 'bucket',
              Prefix: '',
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

      mock.getOnce(
        `${MOCK_S3_STORAGE.host}?list-type=2&prefix=snapshots%2F&delimiter=%2F`,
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
        `${MOCK_S3_STORAGE.host}?list-type=2&prefix=branches%2F&delimiter=%2F`,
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

      // List all nested Resources.
      mock.getOnce(
        `${MOCK_S3_STORAGE.host}?list-type=2&prefix=databases%2F${database.id}%2Fdatabases%2F&delimiter=%2F`,
        {
          body: new XMLBuilder().build({
            ListBucketResult: {
              Name: 'bucket',
              Prefix: '',
              KeyCount: 1,
              IsTruncated: false,
              Contents: {
                Key: `${nestedDatabase.path}`,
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

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${nestedDatabase.path}/db.sqlite`, 200);

      mock.getOnce(
        `${MOCK_S3_STORAGE.host}?list-type=2&prefix=databases%2F${database.id}%2Fsnapshots%2F&delimiter=%2F`,
        {
          body: new XMLBuilder().build({
            ListBucketResult: {
              Name: 'bucket',
              Prefix: '',
              KeyCount: 1,
              IsTruncated: false,
              Contents: {
                Key: `${nestedSnapshot.path}`,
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

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${nestedSnapshot.path}/db.sqlite`, 200);

      mock.getOnce(
        `${MOCK_S3_STORAGE.host}?list-type=2&prefix=databases%2F${database.id}%2Fbranches%2F&delimiter=%2F`,
        {
          body: new XMLBuilder().build({
            ListBucketResult: {
              Name: 'bucket',
              Prefix: '',
              KeyCount: 1,
              IsTruncated: false,
              Contents: {
                Key: `${nestedBranch.path}`,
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

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${nestedBranch.path}/db.sqlite`, 200);

      const resources = await storage
        .list({ parent: database })
        .then((res) => res.map(({ key }) => key));

      // Assert that `storage.list()` returns the expected Resources.
      expect(resources).toContain(nestedDatabase.key);
      expect(resources).toContain(nestedSnapshot.key);
      expect(resources).toContain(nestedBranch.key);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(7);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('with leftover resources', async () => {
    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
      });

      mock.headOnce(MOCK_S3_STORAGE.host, 200);

      await storage.start();

      // Test ------------------------------------------------------------------

      const database = new Selector({ type: 'database', id: crypto.randomUUID() });

      // List all top-level Resources.
      mock.getOnce(
        `${MOCK_S3_STORAGE.host}?list-type=2&prefix=databases%2F&delimiter=%2F`,
        {
          body: new XMLBuilder().build({
            ListBucketResult: {
              Name: 'bucket',
              Prefix: '',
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

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${database.path}/db.sqlite`, 404);

      mock.getOnce(
        `${MOCK_S3_STORAGE.host}?list-type=2&prefix=snapshots%2F&delimiter=%2F`,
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
        `${MOCK_S3_STORAGE.host}?list-type=2&prefix=branches%2F&delimiter=%2F`,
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

      const resources = await storage.list().then((res) => res.map(({ key }) => key));

      // Assert that `storage.list()` returns no Resources.
      expect(resources).toEqual([]);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(5);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });
});
