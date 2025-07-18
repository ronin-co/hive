import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@hive/bun-driver';
import { MemoryStorage } from '@hive/memory-storage';
import { ResourceNotFoundError } from '@hive/sdk/errors';
import { Selector } from '@hive/sdk/selector';
import { SQLITE_FIXTURE } from '@hive/sdk/sqlite';
import { binaryToByteStream } from '@hive/streams';
import { sleep } from 'bun';
import mock from 'fetch-mock';
import { S3Storage } from '@/index';

const MOCK_S3_STORAGE = {
  host: 'https://s3.acme.co/state',
  bucket: 'state',
  accessKeyId: crypto.randomUUID(),
  secretAccessKey: crypto.randomUUID(),
};

describe('S3Storage', () => {
  test('setContents(Database, ByteStream)', async () => {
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

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Test ------------------------------------------------------------------

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, 200);

      // Assert that `setContents` resolves.
      expect(
        await storage.setContents(selector, binaryToByteStream(SQLITE_FIXTURE)),
      ).toBeUndefined();

      // Assert that the binary contents were uploaded.
      expect(
        new Uint8Array((await mock.callHistory.calls()[2]?.request?.arrayBuffer())!),
      ).toEqual(SQLITE_FIXTURE);

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(3);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });

  test('setContents(Database, Uint8Array)', async () => {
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

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Test ------------------------------------------------------------------

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, 200);

      // Assert that `setContents` resolves.
      expect(await storage.setContents(selector, SQLITE_FIXTURE)).toBeUndefined();

      // Assert that the binary contents were uploaded.
      expect(
        new Uint8Array((await mock.callHistory.calls()[2]?.request?.arrayBuffer())!),
      ).toEqual(SQLITE_FIXTURE);

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(3);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });

  test('setContents(Database, Database)', async () => {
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

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      const resource = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Test ------------------------------------------------------------------

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/db.sqlite`, 200);

      // Assert that `setContents` resolves.
      expect(await storage.setContents(resource, source)).toBeUndefined();

      // Assert that a copy request was made.
      expect(
        mock.callHistory.calls()[2]?.request?.headers.get('x-amz-copy-source'),
      ).toEqual(`/${MOCK_S3_STORAGE.bucket}/${source.path}/db.sqlite`);

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(3);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });

  test('setContents(Database, Database (cached))', async () => {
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

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${source.path}/db.sqlite`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${source.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${source.path}/metadata.json`, 200);

      await storage.create(source, {
        contents: SQLITE_FIXTURE,
        metadata: null,
      });

      const resource = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Test ------------------------------------------------------------------

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/db.sqlite`, 200);

      // Assert that `setContents` resolves.
      expect(await storage.setContents(resource, source)).toBeUndefined();

      // Assert that the binary contents were uploaded.
      expect(
        new Uint8Array((await mock.callHistory.calls()[5]?.request?.arrayBuffer())!),
      ).toEqual(SQLITE_FIXTURE);

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(6);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });

  test('setContents(Database, Database (non-existing))', async () => {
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

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      const resource = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Test ------------------------------------------------------------------

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/db.sqlite`, 404);

      // Assert that `setContents` rejects with a `ResourceNotFoundError`.
      expect(storage.setContents(resource, source)).rejects.toThrow(
        ResourceNotFoundError,
      );

      await sleep(5);

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(3);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });

  test('setContents(Database (cached), ByteStream)', async () => {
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

      const resource = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/db.sqlite`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/metadata.json`, 200);

      await storage.create(resource, {
        contents: SQLITE_FIXTURE,
        metadata: null,
      });

      // Test ------------------------------------------------------------------

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/db.sqlite`, 200);

      // Assert that `setContents` resolves.
      expect(
        await storage.setContents(resource, binaryToByteStream(SQLITE_FIXTURE)),
      ).toBeUndefined();

      // Assert that the binary contents were uploaded.
      expect(
        new Uint8Array((await mock.callHistory.calls()[5]?.request?.arrayBuffer())!),
      ).toEqual(SQLITE_FIXTURE);

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(6);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });

  test('setContents(Database (cached), Uint8Array)', async () => {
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

      const resource = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/db.sqlite`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/metadata.json`, 200);

      await storage.create(resource, {
        contents: SQLITE_FIXTURE,
        metadata: null,
      });

      // Test ------------------------------------------------------------------

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/db.sqlite`, 200);

      // Assert that `setContents` resolves.
      expect(await storage.setContents(resource, SQLITE_FIXTURE)).toBeUndefined();

      // Assert that the binary contents were uploaded.
      expect(
        new Uint8Array((await mock.callHistory.calls()[5]?.request?.arrayBuffer())!),
      ).toEqual(SQLITE_FIXTURE);

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(6);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });

  test('setContents(Database (cached), Database)', async () => {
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

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      const resource = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/db.sqlite`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/metadata.json`, 200);

      await storage.create(resource, {
        contents: SQLITE_FIXTURE,
        metadata: null,
      });

      // Test ------------------------------------------------------------------

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/db.sqlite`, 200);

      // Assert that `setContents` resolves.
      expect(await storage.setContents(resource, source)).toBeUndefined();

      // Assert that a copy request was made.
      expect(
        mock.callHistory.calls()[5]?.request?.headers.get('x-amz-copy-source'),
      ).toEqual(`/${MOCK_S3_STORAGE.bucket}/${source.path}/db.sqlite`);

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(6);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });

  test('setContents(Database (cached), Database (cached))', async () => {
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

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${source.path}/db.sqlite`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${source.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${source.path}/metadata.json`, 200);

      await storage.create(source, {
        contents: SQLITE_FIXTURE,
        metadata: null,
      });

      const resource = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/db.sqlite`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/metadata.json`, 200);

      await storage.create(resource, {
        contents: SQLITE_FIXTURE,
        metadata: null,
      });

      // Test ------------------------------------------------------------------

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/db.sqlite`, 200);

      // Assert that `setContents` resolves.
      expect(await storage.setContents(resource, source)).toBeUndefined();

      // Assert that the binary contents were uploaded.
      expect(
        new Uint8Array((await mock.callHistory.calls()[8]?.request?.arrayBuffer())!),
      ).toEqual(SQLITE_FIXTURE);

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(9);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });

  test('setContents(Database (cached), Database (non-existing))', async () => {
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

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      const resource = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/db.sqlite`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/metadata.json`, 200);

      await storage.create(resource, {
        contents: SQLITE_FIXTURE,
        metadata: null,
      });

      // Test ------------------------------------------------------------------

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/db.sqlite`, 404);

      // Assert that `setContents` rejects with a `ResourceNotFoundError`.
      expect(storage.setContents(resource, source)).rejects.toThrow(
        ResourceNotFoundError,
      );

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(6);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });

  test('setContents(Database (non-existing), ByteStream)', async () => {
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

      const resource = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Test ------------------------------------------------------------------

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/db.sqlite`, 404);

      // Assert that `setContents` rejects with a `ResourceNotFoundError`.
      expect(
        storage.setContents(resource, binaryToByteStream(SQLITE_FIXTURE)),
      ).rejects.toThrow(ResourceNotFoundError);

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(2);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });

  test('setContents(Database (non-existing), Uint8Array)', async () => {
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

      const resource = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Test ------------------------------------------------------------------

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/db.sqlite`, 404);

      // Assert that `setContents` rejects with a `ResourceNotFoundError`.
      expect(storage.setContents(resource, SQLITE_FIXTURE)).rejects.toThrow(
        ResourceNotFoundError,
      );

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(2);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });

  test('setContents(Database (non-existing), Database)', async () => {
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

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      const resource = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Test ------------------------------------------------------------------

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/db.sqlite`, 404);

      // Assert that `setContents` rejects with a `ResourceNotFoundError`.
      expect(storage.setContents(resource, source)).rejects.toThrow(
        ResourceNotFoundError,
      );

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(2);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });

  test('setContents(Database (non-existing), Database (cached))', async () => {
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

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${source.path}/db.sqlite`, 404);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${source.path}/db.sqlite`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${source.path}/metadata.json`, 200);

      await storage.create(source, {
        contents: SQLITE_FIXTURE,
        metadata: null,
      });

      const resource = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Test ------------------------------------------------------------------

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/db.sqlite`, 404);

      // Assert that `setContents()` rejects with a `ResourceNotFoundError`.
      expect(storage.setContents(resource, source)).rejects.toThrow(
        ResourceNotFoundError,
      );

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(5);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });

  test('setContents(Database (non-existing), Database (non-existing))', async () => {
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

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      const resource = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Test ------------------------------------------------------------------

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/db.sqlite`, 404);

      // Assert that `setContents` rejects with a `ResourceNotFoundError`.
      expect(storage.setContents(resource, source)).rejects.toThrow(
        ResourceNotFoundError,
      );

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(2);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });
});
