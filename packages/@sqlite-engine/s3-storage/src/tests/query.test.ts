import { describe, expect, test } from 'bun:test';
import { S3Storage } from '@/index';
import { BunDriver } from '@sqlite-engine/bun-driver';
import {
  Resource,
  ResourceNotFoundError,
  SQLITE_FIXTURE,
  Selector,
} from '@sqlite-engine/sdk';
import mock from 'fetch-mock';
import { MemoryStorage } from '@sqlite-engine/memory-storage';

const MOCK_S3_STORAGE = {
  host: 'https://s3.acme.co/state',
  bucket: 'state',
  accessKeyId: crypto.randomUUID(),
  secretAccessKey: crypto.randomUUID(),
};

describe('S3Storage', () => {
  test('query(Selector, Query (read))', async () => {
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

      const resource = new Resource({
        storage,
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
      });

      // Test ------------------------------------------------------------------

      mock.getOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, {
        body: SQLITE_FIXTURE,
      });

      // Assert that querying the Resource returns the expected results.
      expect(
        storage.query<[{ 1: number }]>(resource.selector, {
          statements: ['SELECT 1'],
          transaction: 'DEFERRED',
          raw: false,
        }),
      ).resolves.toEqual([{ statement: 'SELECT 1', rows: [{ 1: 1 }] }]);

      // Assert that no modification was recorded.
      expect(storage.modifications.has(resource.selector.key)).toBe(false);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(2);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('query(Selector, Query (write))', async () => {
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

      // Test ------------------------------------------------------------------

      // Assert that querying the Resource returns the expected results.
      expect(
        storage.query<[{ 1: number }]>(resource.selector, {
          statements: ['CREATE TABLE samples (sample TEXT);'],
          transaction: 'DEFERRED',
          raw: false,
        }),
      ).resolves.toEqual([
        { statement: 'CREATE TABLE samples (sample TEXT);', rows: [] },
      ]);

      // Assert that the modification was recorded.
      expect(storage.modifications.has(resource.selector.key)).toBe(true);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(3);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('query(Selector (cached), Query (read))', async () => {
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

      // Test ------------------------------------------------------------------

      // Assert that querying the Resource returns the expected results.
      expect(
        storage.query<[{ 1: number }]>(resource.selector, {
          statements: ['SELECT 1'],
          transaction: 'DEFERRED',
          raw: false,
        }),
      ).resolves.toEqual([{ statement: 'SELECT 1', rows: [{ 1: 1 }] }]);

      // Assert that no modification was recorded.
      expect(storage.modifications.has(resource.selector.key)).toBe(false);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(3);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('query(Selector (cached), Query (write))', async () => {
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

      // Test ------------------------------------------------------------------

      // Assert that querying the Resource returns the expected results.
      expect(
        storage.query<[{ 1: number }]>(resource.selector, {
          statements: ['CREATE TABLE samples (sample TEXT);'],
          transaction: 'DEFERRED',
          raw: false,
        }),
      ).resolves.toEqual([
        { statement: 'CREATE TABLE samples (sample TEXT);', rows: [] },
      ]);

      // Assert that the modification was recorded.
      expect(storage.modifications.has(resource.selector.key)).toBe(true);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(3);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('query(Selector (non-existing), Query)', async () => {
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

      const resource = new Resource({
        storage,
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
      });

      // Test ------------------------------------------------------------------

      mock.getOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, 404);

      // Assert that querying the Resource rejects with a `ResourceNotFoundError`.
      expect(
        storage.query<[{ 1: number }]>(resource.selector, {
          statements: ['SELECT 1'],
          transaction: 'DEFERRED',
          raw: false,
        }),
      ).rejects.toThrow(ResourceNotFoundError);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('query(Resource, Query (read))', async () => {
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

      // Test ------------------------------------------------------------------

      // Assert that querying the Resource returns the expected results.
      expect(
        storage.query<[{ 1: number }]>(resource, {
          statements: ['SELECT 1'],
          transaction: 'DEFERRED',
          raw: false,
        }),
      ).resolves.toEqual([{ statement: 'SELECT 1', rows: [{ 1: 1 }] }]);

      // Assert that no modification was recorded.
      expect(storage.modifications.has(resource.selector.key)).toBe(false);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(3);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('query(Resource, Query (write))', async () => {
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

      // Test ------------------------------------------------------------------

      // Assert that querying the Resource returns the expected results.
      expect(
        storage.query<[{ 1: number }]>(resource, {
          statements: ['CREATE TABLE samples (sample TEXT);'],
          transaction: 'DEFERRED',
          raw: false,
        }),
      ).resolves.toEqual([
        { statement: 'CREATE TABLE samples (sample TEXT);', rows: [] },
      ]);

      // Assert that the modification was recorded.
      expect(storage.modifications.has(resource.selector.key)).toBe(true);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(3);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('query(Resource (cached), Query (read))', async () => {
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

      const resource = new Resource({
        storage,
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
      });

      // Test ------------------------------------------------------------------

      mock.getOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, {
        body: SQLITE_FIXTURE,
      });

      // Assert that querying the Resource returns the expected results.
      expect(
        storage.query<[{ 1: number }]>(resource, {
          statements: ['SELECT 1'],
          transaction: 'DEFERRED',
          raw: false,
        }),
      ).resolves.toEqual([{ statement: 'SELECT 1', rows: [{ 1: 1 }] }]);

      // Assert that no modification was recorded.
      expect(storage.modifications.has(resource.selector.key)).toBe(false);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(2);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('query(Resource (cached), Query (write))', async () => {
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

      const resource = new Resource({
        storage,
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
      });

      // Test ------------------------------------------------------------------

      mock.getOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, {
        body: SQLITE_FIXTURE,
      });

      // Assert that querying the Resource returns the expected results.
      expect(
        storage.query<[{ 1: number }]>(resource, {
          statements: ['CREATE TABLE samples (sample TEXT);'],
          transaction: 'DEFERRED',
          raw: false,
        }),
      ).resolves.toEqual([
        { statement: 'CREATE TABLE samples (sample TEXT);', rows: [] },
      ]);

      // Assert that the modification was recorded.
      expect(storage.modifications.has(resource.selector.key)).toBe(true);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(2);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('query(Resource (non-existing), Query)', async () => {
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

      const resource = new Resource({
        storage,
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
      });

      // Test ------------------------------------------------------------------

      mock.getOnce(`${MOCK_S3_STORAGE.host}/${resource.selector.path}/db.sqlite`, 404);

      // Assert that querying the Resource rejects with a `ResourceNotFoundError`.
      expect(
        storage.query<[{ 1: number }]>(resource, {
          statements: ['SELECT 1'],
          transaction: 'DEFERRED',
          raw: false,
        }),
      ).rejects.toThrow(ResourceNotFoundError);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });
});
