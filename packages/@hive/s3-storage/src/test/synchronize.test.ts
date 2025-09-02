import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@hive/bun-driver';
import { MemoryStorage } from '@hive/memory-storage';
import type { UnexpectedErrorEvent } from '@hive/sdk/events';
import { Selector } from '@hive/sdk/selector';
import { SQLITE_FIXTURE } from '@hive/sdk/sqlite';
import { sleep } from 'bun';
import mock from 'fetch-mock';
import { S3Storage } from '@/index';
import { ObjectNotAccessibleError } from '@/s3-client';

const ARTIFICIAL_DELAY = 'GITHUB_ACTIONS' in process.env ? 50 : 10;

const MOCK_S3_STORAGE = {
  host: 'https://s3.acme.co/state',
  bucket: 'state',
  accessKeyId: crypto.randomUUID(),
  secretAccessKey: crypto.randomUUID(),
};

describe('S3Storage', () => {
  test('synchronize()', async () => {
    try {
      // Setup ---------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
        cache: ({ driver }) => new MemoryStorage({ driver }),
      });

      mock.headOnce(MOCK_S3_STORAGE.host, 200);

      await storage.start();

      // Create a Database.
      const database = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Create a Namespace.
      const namespace = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${database.path}/db.sqlite`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${database.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${database.path}/metadata.json`, 200);

      await storage.create(database);

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${namespace.path}/metadata.json`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${namespace.path}/metadata.json`, 200);

      await storage.create(namespace);

      // Test ----------------------------------------------------------------

      // Assert that `synchronize` resolves.
      expect(await storage.synchronizeResources()).toBeUndefined();

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(6);
    } finally {
      // Cleanup -------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });

  test('synchronize() (error)', async () => {
    try {
      // Setup ---------------------------------------------------------------

      mock.mockGlobal();

      const errors = new Array<UnexpectedErrorEvent>();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
        cache: ({ driver }) => new MemoryStorage({ driver }),
        maxUnsyncedModifications: 1_000,
        onError: (event) => errors.push(event),
      });

      mock.headOnce(MOCK_S3_STORAGE.host, 200);

      await storage.start();

      // Create a Database.
      const database = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Create a Namespace.
      const namespace = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${database.path}/db.sqlite`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${database.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${database.path}/metadata.json`, 200);

      await storage.create(database);

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${namespace.path}/metadata.json`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${namespace.path}/metadata.json`, 200);

      await storage.create(namespace);

      // Test ----------------------------------------------------------------

      // Set the number of modifications to exceed the threshold for the Database.
      storage.managed.set(database.key, {
        modifications: {
          pending: 1_001,
          first: Date.now(),
        },
      });

      // Set the number of modifications to exceed the threshold for the Namespace.
      storage.managed.set(namespace.key, {
        modifications: {
          pending: 1_001,
          first: Date.now(),
        },
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${database.path}/db.sqlite`, 403);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${namespace.path}/metadata.json`, 403);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${database.path}/metadata.json`, 403);

      // Assert that `synchronize` resolves.
      expect(await storage.synchronizeResources()).toBeUndefined();

      await sleep(ARTIFICIAL_DELAY);

      // Assert that two error events were emitted, one for each Resource.
      expect(errors).toHaveLength(2);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(9);
    } finally {
      // Cleanup -------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });

  test('synchronize() (threshold exceeded)', async () => {
    try {
      // Setup ---------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
        cache: ({ driver }) => new MemoryStorage({ driver }),
        maxUnsyncedModifications: 1_000,
      });

      mock.headOnce(MOCK_S3_STORAGE.host, 200);

      await storage.start();

      // Create a Database.
      const database = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Create a Namespace.
      const namespace = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${database.path}/db.sqlite`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${database.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${database.path}/metadata.json`, 200);

      await storage.create(database);

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${namespace.path}/metadata.json`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${namespace.path}/metadata.json`, 200);

      await storage.create(namespace);

      // Test ----------------------------------------------------------------

      // Set the number of modifications to exceed the threshold for the Database.
      storage.managed.set(database.key, {
        modifications: {
          pending: 1_001,
          first: Date.now(),
        },
      });

      // Set the number of modifications to exceed the threshold for the Namespace.
      storage.managed.set(namespace.key, {
        modifications: {
          pending: 1_001,
          first: Date.now(),
        },
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${database.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${database.path}/metadata.json`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${namespace.path}/metadata.json`, 200);

      // Assert that `synchronize` resolves.
      expect(await storage.synchronizeResources()).toBeUndefined();

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(9);
    } finally {
      // Cleanup -------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });

  test('synchronize() (interval reached)', async () => {
    try {
      // Setup ---------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
        cache: ({ driver }) => new MemoryStorage({ driver }),
        maxUnsyncedDuration: 15 * 60 * 1000,
      });

      mock.headOnce(MOCK_S3_STORAGE.host, 200);

      await storage.start();

      // Create a Database.
      const database = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Create a Namespace.
      const namespace = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${database.path}/db.sqlite`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${database.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${database.path}/metadata.json`, 200);

      await storage.create(database);

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${namespace.path}/metadata.json`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${namespace.path}/metadata.json`, 200);

      await storage.create(namespace);

      // Test ----------------------------------------------------------------

      // Set the first modification to be before the interval threshold for
      // the Database.
      storage.managed.set(database.key, {
        modifications: {
          pending: 1,
          first: Date.now() - 15 * 60 * 1000 - 1,
        },
      });

      // Set the first modification to be before the interval threshold for
      // the Namespace.
      storage.managed.set(namespace.key, {
        modifications: {
          pending: 1,
          first: Date.now() - 15 * 60 * 1000 - 1,
        },
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${database.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${database.path}/metadata.json`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${namespace.path}/metadata.json`, 200);

      // Assert that `synchronize` resolves.
      expect(await storage.synchronizeResources()).toBeUndefined();

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(9);
    } finally {
      // Cleanup -------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });

  test('synchronize({ force: true })', async () => {
    try {
      // Setup ---------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
        cache: ({ driver }) => new MemoryStorage({ driver }),
        maxUnsyncedDuration: 15 * 60 * 1000,
      });

      mock.headOnce(MOCK_S3_STORAGE.host, 200);

      await storage.start();

      // Create a Database.
      const database = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Create a Namespace.
      const namespace = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${database.path}/db.sqlite`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${database.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${database.path}/metadata.json`, 200);

      await storage.create(database);

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${namespace.path}/metadata.json`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${namespace.path}/metadata.json`, 200);

      await storage.create(namespace);

      // Test ----------------------------------------------------------------

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${database.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${database.path}/metadata.json`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${namespace.path}/metadata.json`, 200);

      // Assert that `synchronize` resolves.
      expect(await storage.synchronizeResources({ force: true })).toBeUndefined();

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(9);
    } finally {
      // Cleanup -------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });

  test('synchronizeResource(Database)', async () => {
    try {
      // Setup ---------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
        cache: ({ driver }) => new MemoryStorage({ driver }),
      });

      mock.headOnce(MOCK_S3_STORAGE.host, 200);

      await storage.start();

      // Create a Database.
      const database = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${database.path}/db.sqlite`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${database.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${database.path}/metadata.json`, 200);

      await storage.create(database, {
        contents: SQLITE_FIXTURE,
        metadata: null,
      });

      // Test ----------------------------------------------------------------

      // Assert that `synchronizeResource` resolves.
      expect(await storage.synchronizeResource(database)).toBeUndefined();

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(4);
    } finally {
      // Cleanup -------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });

  test('synchronizeResource(Database) (error)', async () => {
    try {
      // Setup ---------------------------------------------------------------

      mock.mockGlobal();

      const errors = new Array<UnexpectedErrorEvent>();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
        cache: ({ driver }) => new MemoryStorage({ driver }),
        maxUnsyncedModifications: 1_000,
        onError: (event) => errors.push(event),
      });

      mock.headOnce(MOCK_S3_STORAGE.host, 200);

      await storage.start();

      // Create a Database.
      const database = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${database.path}/db.sqlite`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${database.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${database.path}/metadata.json`, 200);

      await storage.create(database, {
        contents: SQLITE_FIXTURE,
        metadata: null,
      });

      // Test ----------------------------------------------------------------

      // Set the number of modifications to exceed the threshold.
      storage.managed.set(database.key, {
        modifications: {
          pending: 1_001,
          first: Date.now(),
        },
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${database.path}/db.sqlite`, 403);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${database.path}/metadata.json`, 403);

      // Assert that `synchronizeResource` rejects a `ResourceNotSynchronizedError`.
      expect(storage.synchronizeResource(database, { force: true })).rejects.toThrow(
        ObjectNotAccessibleError,
      );

      await sleep(ARTIFICIAL_DELAY);

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(6);
    } finally {
      // Cleanup -------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });

  test('synchronizeResource(Database (threshold exceeded))', async () => {
    try {
      // Setup ---------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
        cache: ({ driver }) => new MemoryStorage({ driver }),
        maxUnsyncedModifications: 1_000,
      });

      mock.headOnce(MOCK_S3_STORAGE.host, 200);

      await storage.start();

      // Create a Database.
      const database = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${database.path}/db.sqlite`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${database.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${database.path}/metadata.json`, 200);

      await storage.create(database, {
        contents: SQLITE_FIXTURE,
        metadata: null,
      });

      // Test ----------------------------------------------------------------

      // Set the number of modifications to exceed the threshold.
      storage.managed.set(database.key, {
        modifications: {
          pending: 1_001,
          first: Date.now(),
        },
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${database.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${database.path}/metadata.json`, 200);

      // Assert that `synchronizeResource` resolves.
      expect(await storage.synchronizeResource(database)).toBeUndefined();

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(6);
    } finally {
      // Cleanup -------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });

  test('synchronizeResource(Database (interval reached))', async () => {
    try {
      // Setup ---------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
        cache: ({ driver }) => new MemoryStorage({ driver }),
        maxUnsyncedDuration: 15 * 60 * 1000,
      });

      mock.headOnce(MOCK_S3_STORAGE.host, 200);

      await storage.start();

      // Create a Database.
      const database = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${database.path}/db.sqlite`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${database.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${database.path}/metadata.json`, 200);

      await storage.create(database, {
        contents: SQLITE_FIXTURE,
        metadata: null,
      });

      // Test ----------------------------------------------------------------

      // Set the first modification to be before the interval threshold.
      storage.managed.set(database.key, {
        modifications: {
          pending: 1,
          first: Date.now() - 15 * 60 * 1000 - 1,
        },
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${database.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${database.path}/metadata.json`, 200);

      // Assert that `synchronizeResource` resolves.
      expect(await storage.synchronizeResource(database)).toBeUndefined();

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(6);
    } finally {
      // Cleanup -------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });

  test('synchronizeResource(Database), { force: true })', async () => {
    try {
      // Setup ---------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
        cache: ({ driver }) => new MemoryStorage({ driver }),
      });

      mock.headOnce(MOCK_S3_STORAGE.host, 200);

      await storage.start();

      // Create a Database.
      const database = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${database.path}/db.sqlite`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${database.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${database.path}/metadata.json`, 200);

      await storage.create(database, {
        contents: SQLITE_FIXTURE,
        metadata: null,
      });

      // Test ----------------------------------------------------------------

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${database.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${database.path}/metadata.json`, 200);

      // Assert that `synchronizeResource` resolves.
      expect(
        await storage.synchronizeResource(database, { force: true }),
      ).toBeUndefined();

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(6);
    } finally {
      // Cleanup -------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });

  test('synchronizeResource(Namespace)', async () => {
    try {
      // Setup ---------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
        cache: ({ driver }) => new MemoryStorage({ driver }),
      });

      mock.headOnce(MOCK_S3_STORAGE.host, 200);

      await storage.start();

      // Create a Namespace.
      const namespace = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${namespace.path}/metadata.json`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${namespace.path}/metadata.json`, 200);

      await storage.create(namespace);

      // Test ----------------------------------------------------------------

      // Assert that `synchronizeResource` resolves.
      expect(await storage.synchronizeResource(namespace)).toBeUndefined();

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(3);
    } finally {
      // Cleanup -------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });

  test('synchronizeResource(Namespace) (error)', async () => {
    try {
      // Setup ---------------------------------------------------------------

      mock.mockGlobal();

      const errors = new Array<UnexpectedErrorEvent>();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
        cache: ({ driver }) => new MemoryStorage({ driver }),
        maxUnsyncedModifications: 1_000,
        onError: (event) => errors.push(event),
      });

      mock.headOnce(MOCK_S3_STORAGE.host, 200);

      await storage.start();

      // Create a Namespace.
      const namespace = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${namespace.path}/metadata.json`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${namespace.path}/metadata.json`, 200);

      await storage.create(namespace);

      // Test ----------------------------------------------------------------

      // Set the number of modifications to exceed the threshold.
      storage.managed.set(namespace.key, {
        modifications: {
          pending: 1_001,
          first: Date.now(),
        },
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${namespace.path}/metadata.json`, 403);

      // Assert that `synchronizeResource` rejects a `ResourceNotSynchronizedError`.
      expect(storage.synchronizeResource(namespace, { force: true })).rejects.toThrow(
        ObjectNotAccessibleError,
      );

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(4);
    } finally {
      // Cleanup -------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });

  test('synchronizeResource(Namespace (threshold exceeded))', async () => {
    try {
      // Setup ---------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
        cache: ({ driver }) => new MemoryStorage({ driver }),
        maxUnsyncedModifications: 1_000,
      });

      mock.headOnce(MOCK_S3_STORAGE.host, 200);

      await storage.start();

      // Create a Namespace.
      const namespace = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${namespace.path}/metadata.json`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${namespace.path}/metadata.json`, 200);

      await storage.create(namespace);

      // Test ----------------------------------------------------------------

      // Set the number of modifications to exceed the threshold.
      storage.managed.set(namespace.key, {
        modifications: {
          pending: 1_001,
          first: Date.now(),
        },
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${namespace.path}/metadata.json`, 200);

      // Assert that `synchronizeResource` resolves.
      expect(await storage.synchronizeResource(namespace)).toBeUndefined();

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(4);
    } finally {
      // Cleanup -------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });

  test('synchronizeResource(Namespace (interval reached))', async () => {
    try {
      // Setup ---------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
        cache: ({ driver }) => new MemoryStorage({ driver }),
        maxUnsyncedDuration: 15 * 60 * 1000,
      });

      mock.headOnce(MOCK_S3_STORAGE.host, 200);

      await storage.start();

      // Create a Namespace.
      const namespace = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${namespace.path}/metadata.json`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${namespace.path}/metadata.json`, 200);

      await storage.create(namespace);

      // Test ----------------------------------------------------------------

      // Set the first modification to be before the interval threshold.
      storage.managed.set(namespace.key, {
        modifications: {
          pending: 1,
          first: Date.now() - 15 * 60 * 1000 - 1,
        },
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${namespace.path}/metadata.json`, 200);

      // Assert that `synchronizeResource` resolves.
      expect(await storage.synchronizeResource(namespace)).toBeUndefined();

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(4);
    } finally {
      // Cleanup -------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });

  test('synchronizeResource(Namespace, { force: true })', async () => {
    try {
      // Setup ---------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        driver: new BunDriver(),
        s3: MOCK_S3_STORAGE,
        cache: ({ driver }) => new MemoryStorage({ driver }),
      });

      mock.headOnce(MOCK_S3_STORAGE.host, 200);

      await storage.start();

      // Create a Namespace.
      const namespace = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${namespace.path}/metadata.json`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${namespace.path}/metadata.json`, 200);

      await storage.create(namespace);

      // Test ----------------------------------------------------------------

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${namespace.path}/metadata.json`, 200);

      // Assert that `synchronizeResource` resolves.
      expect(
        await storage.synchronizeResource(namespace, { force: true }),
      ).toBeUndefined();

      // Assert that all expected requests were made.
      expect(mock.callHistory.calls()).toHaveLength(4);
    } finally {
      // Cleanup -------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });
});
