import { describe, expect, test } from 'bun:test';
import { S3Storage } from '@/index';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import {
  Resource,
  ResourceNotFoundError,
  SQLITE_FIXTURE,
  Selector,
} from '@sqlite-engine/sdk';
import { XMLBuilder } from 'fast-xml-parser';
import mock from 'fetch-mock';

const MOCK_S3_STORAGE = {
  host: 'https://s3.acme.co/state',
  bucket: 'state',
  accessKeyId: crypto.randomUUID(),
  secretAccessKey: crypto.randomUUID(),
};

describe('S3Storage', () => {
  test('list()', async () => {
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

      // Assert that `storage.list()` resolves.
      expect(await storage.list()).toEqual([]);

      const parent = new Resource({
        storage,
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${parent.selector.path}/db.sqlite`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${parent.selector.path}/db.sqlite`, 200);

      // Create a new parent Resource.
      await storage.create(parent, SQLITE_FIXTURE);

      const resource = new Resource({
        storage,
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
          parent,
        }),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${parent.selector.path}/db.sqlite`, 200);

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, 200);

      // Create a new child Resource.
      await storage.create(resource, SQLITE_FIXTURE);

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
                Key: `${parent.selector.path}`,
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

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${parent.selector.path}/db.sqlite`, 200);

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

      // Assert that `storage.list()` resolves only the root Resource.
      expect(storage.list()).resolves.toEqual([expect.any(Selector)]);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(13);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });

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

      // Assert that `storage.list()` resolves.
      expect(await storage.list({ parent: null })).toEqual([]);

      const parent = new Resource({
        storage,
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${parent.selector.path}/db.sqlite`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${parent.selector.path}/db.sqlite`, 200);

      // Create a new parent Resource.
      await storage.create(parent, SQLITE_FIXTURE);

      const resource = new Resource({
        storage,
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
          parent,
        }),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${parent.selector.path}/db.sqlite`, 200);

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, 200);

      // Create a new child Resource.
      await storage.create(resource, SQLITE_FIXTURE);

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
                Key: `${parent.selector.path}`,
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

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${parent.selector.path}/db.sqlite`, 200);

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

      // Assert that `storage.list()` resolves only the root Resource.
      expect(storage.list({ parent: null })).resolves.toEqual([expect.any(Selector)]);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(13);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('list({ parent: Selector })', async () => {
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

      const parent = new Resource({
        storage,
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
      });

      const resource = new Resource({
        storage,
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
          parent,
        }),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${parent.selector.path}/db.sqlite`, 200);

      mock.getOnce(
        `${MOCK_S3_STORAGE.host}?list-type=2&prefix=${encodeURIComponent(parent.selector.path)}%2Fdatabases%2F&delimiter=%2F`,
        {
          body: new XMLBuilder().build({
            ListBucketResult: {
              Name: 'bucket',
              Prefix: '',
              KeyCount: 1,
              IsTruncated: false,
              Contents: {
                Key: `${resource.selector.path}`,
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

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, 200);

      mock.getOnce(
        `${MOCK_S3_STORAGE.host}?list-type=2&prefix=${encodeURIComponent(parent.selector.path)}%2Fsnapshots%2F&delimiter=%2F`,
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
        `${MOCK_S3_STORAGE.host}?list-type=2&prefix=${encodeURIComponent(parent.selector.path)}%2Fbranches%2F&delimiter=%2F`,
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

      // Assert that `storage.list()` resolves only the root Resource.
      expect(storage.list({ parent: parent.selector })).resolves.toEqual([
        expect.any(Selector),
      ]);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(6);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('list({ parent: Selector (cached)})', async () => {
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

      const parent = new Resource({
        storage,
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${parent.selector.path}/db.sqlite`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${parent.selector.path}/db.sqlite`, 200);

      // Create a new parent Resource.
      await storage.create(parent, SQLITE_FIXTURE);

      const resource = new Resource({
        storage,
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
          parent,
        }),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${parent.selector.path}/db.sqlite`, 200);

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, 200);

      // Create a new child Resource.
      await storage.create(resource, SQLITE_FIXTURE);

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${parent.selector.path}/db.sqlite`, 200);

      mock.getOnce(
        `${MOCK_S3_STORAGE.host}?list-type=2&prefix=${encodeURIComponent(parent.selector.path)}%2Fdatabases%2F&delimiter=%2F`,
        {
          body: new XMLBuilder().build({
            ListBucketResult: {
              Name: 'bucket',
              Prefix: '',
              KeyCount: 1,
              IsTruncated: false,
              Contents: {
                Key: `${resource.selector.path}`,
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

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, 200);

      mock.getOnce(
        `${MOCK_S3_STORAGE.host}?list-type=2&prefix=${encodeURIComponent(parent.selector.path)}%2Fsnapshots%2F&delimiter=%2F`,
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
        `${MOCK_S3_STORAGE.host}?list-type=2&prefix=${encodeURIComponent(parent.selector.path)}%2Fbranches%2F&delimiter=%2F`,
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

      // Assert that `storage.list()` resolves only the child Resource.
      expect(storage.list({ parent: parent.selector })).resolves.toEqual([
        expect.any(Selector),
      ]);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(11);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('list({ parent: Selector (non-existing)})', async () => {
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

      const parent = new Resource({
        storage,
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${parent.selector.path}/db.sqlite`, 404);

      // Assert that `storage.list()` rejects with a `ResourceNotFoundError`.
      expect(storage.list({ parent: parent.selector })).rejects.toThrow(
        ResourceNotFoundError,
      );

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(2);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });
});
