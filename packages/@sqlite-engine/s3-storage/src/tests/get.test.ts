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
import mock from 'fetch-mock';

const MOCK_S3_STORAGE = {
  host: 'https://s3.acme.co/state',
  bucket: 'state',
  accessKeyId: crypto.randomUUID(),
  secretAccessKey: crypto.randomUUID(),
};

describe('S3Storage', () => {
  test('get(Selector)', async () => {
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

      const resource = new Resource({
        storage,
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
      });

      mock.getOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, {
        body: SQLITE_FIXTURE,
      });

      // Assert that `storage.get(selector)` returns a `Resource` instance.
      expect(await storage.get(resource.selector)).toBeInstanceOf(Resource);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(2);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });

  // biome-ignore lint/suspicious/noSkippedTests: TODO (@juriadams): Implement with log-based negotiation.
  test.skip('get(Selector (cached))', async () => {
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

      const resource = new Resource({
        storage,
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, {
        body: SQLITE_FIXTURE,
      });

      await storage.create(resource, SQLITE_FIXTURE);

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, {
        headers: {
          'content-length': SQLITE_FIXTURE.length.toString(),
          etag: '"1094b9d9d14d2e8d4ce01cfabb82b645"',
        },
      });

      // Assert that `storage.get(selector)` returns a `Resource` instance.
      expect(await storage.get(resource.selector)).toBeInstanceOf(Resource);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(4);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('get(Selector (cached but stale))', async () => {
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

      const resource = new Resource({
        storage,
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, {
        body: SQLITE_FIXTURE,
      });

      await storage.create(resource, SQLITE_FIXTURE);

      // TODO (@juriadams): Implement with log-based negotiation.
      // mock.headOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, {
      //   headers: {
      //     'content-length': SQLITE_FIXTURE.length.toString(),
      //     etag: `"${crypto.randomUUID()}"`,
      //   },
      // });

      mock.getOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, {
        body: SQLITE_FIXTURE,
      });

      // Assert that `storage.get(selector)` returns a `Resource` instance.
      expect(await storage.get(resource.selector)).toBeInstanceOf(Resource);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(4);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('get(Selector (non-existing))', async () => {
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

      const resource = new Resource({
        storage,
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
      });

      mock.getOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, 404);

      // Assert that `storage.get(selector)` rejects with a `ResourceNotFoundError`.
      expect(storage.get(resource.selector)).rejects.toThrow(ResourceNotFoundError);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(2);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('get(Resource)', async () => {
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

      const resource = new Resource({
        storage,
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
      });

      mock.getOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, {
        body: SQLITE_FIXTURE,
        headers: {
          'content-length': SQLITE_FIXTURE.length.toString(),
          etag: '"1094b9d9d14d2e8d4ce01cfabb82b645"',
        },
      });

      // Assert that `storage.get(resource)` returns a `Resource` instance.
      expect(await storage.get(resource)).toBeInstanceOf(Resource);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(2);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });

  // biome-ignore lint/suspicious/noSkippedTests: TODO (@juriadams): Implement with log-based negotiation.
  test.skip('get(Resource (cached))', async () => {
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

      const resource = new Resource({
        storage,
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, 200);

      await storage.create(resource, SQLITE_FIXTURE);

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, {
        headers: {
          'content-length': SQLITE_FIXTURE.length.toString(),
          etag: '"1094b9d9d14d2e8d4ce01cfabb82b645"',
        },
      });

      // Assert that `storage.get(resource)` returns a `Resource` instance.
      expect(await storage.get(resource)).toBeInstanceOf(Resource);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(4);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('get(Resource (cached but stale))', async () => {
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

      const resource = new Resource({
        storage,
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, 200);

      await storage.create(resource, SQLITE_FIXTURE);

      // TODO (@juriadams): Implement with log-based negotiation.
      // mock.headOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, {
      //   headers: {
      //     'content-length': SQLITE_FIXTURE.length.toString(),
      //     etag: `"${crypto.randomUUID()}"`,
      //   },
      // });

      mock.getOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, {
        body: SQLITE_FIXTURE,
      });

      // Assert that `storage.get(resource)` returns a `Resource` instance.
      expect(await storage.get(resource)).toBeInstanceOf(Resource);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(4);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('get(Resource (non-existing))', async () => {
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

      const resource = new Resource({
        storage,
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
      });

      mock.getOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, 404);

      // Assert that `storage.get(resource)` rejects with a `ResourceNotFoundError`.
      expect(storage.get(resource)).rejects.toThrow(ResourceNotFoundError);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(2);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });
});
