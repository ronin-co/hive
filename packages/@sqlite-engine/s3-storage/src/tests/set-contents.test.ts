import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import { ResourceNotFoundError, Selector, SQLITE_FIXTURE } from '@sqlite-engine/sdk';
import { binaryToByteStream } from '@sqlite-engine/streams';
import mock from 'fetch-mock';
import { S3Storage } from '@/index';

const MOCK_S3_STORAGE = {
  host: 'https://s3.acme.co/state',
  bucket: 'state',
  accessKeyId: crypto.randomUUID(),
  secretAccessKey: crypto.randomUUID(),
};

describe('S3Storage', () => {
  test('setContents(Selector, ByteStream)', async () => {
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

      // Assert that `setContents()` resolves.
      await storage.setContents(selector, binaryToByteStream(SQLITE_FIXTURE));

      // Assert that the binary contents were uploaded.
      expect(
        new Uint8Array((await mock.callHistory.calls()[2]?.request?.arrayBuffer())!),
      ).toEqual(SQLITE_FIXTURE);

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(3);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('setContents(Selector, Uint8Array)', async () => {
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

      // Assert that `setContents()` resolves.
      await storage.setContents(selector, SQLITE_FIXTURE);

      // Assert that the binary contents were uploaded.
      expect(
        new Uint8Array((await mock.callHistory.calls()[2]?.request?.arrayBuffer())!),
      ).toEqual(SQLITE_FIXTURE);

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(3);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('setContents(Selector, Selector)', async () => {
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

      // Assert that `setContents()` resolves.
      await storage.setContents(resource, source);

      // Assert that a copy request was made.
      expect(
        mock.callHistory.calls()[2]?.request?.headers.get('x-amz-copy-source'),
      ).toEqual(`/${MOCK_S3_STORAGE.bucket}/${source.path}/db.sqlite`);

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(3);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('setContents(Selector, Selector (cached))', async () => {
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

      await storage.create(source, SQLITE_FIXTURE);

      const resource = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Test ------------------------------------------------------------------

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/db.sqlite`, 200);
      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/db.sqlite`, 200);

      // Assert that `setContents()` resolves.
      await storage.setContents(resource, source);

      // Assert that the binary contents were uploaded.
      expect(
        new Uint8Array((await mock.callHistory.calls()[4]?.request?.arrayBuffer())!),
      ).toEqual(SQLITE_FIXTURE);

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(5);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('setContents(Selector, Selector (non-existing))', async () => {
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

      // Assert that `setContents()` rejects with a `ResourceNotFoundError`.
      expect(storage.setContents(resource, source)).rejects.toThrow(
        ResourceNotFoundError,
      );

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(3);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('setContents(Selector (cached), ByteStream)', async () => {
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

      await storage.create(resource, SQLITE_FIXTURE);

      // Test ------------------------------------------------------------------

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/db.sqlite`, 200);
      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/db.sqlite`, 200);

      // Assert that `setContents()` resolves.
      await storage.setContents(resource, binaryToByteStream(SQLITE_FIXTURE));

      // Assert that the binary contents were uploaded.
      expect(
        new Uint8Array((await mock.callHistory.calls()[4]?.request?.arrayBuffer())!),
      ).toEqual(SQLITE_FIXTURE);

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(5);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('setContents(Selector (cached), Uint8Array)', async () => {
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

      await storage.create(resource, SQLITE_FIXTURE);

      // Test ------------------------------------------------------------------

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/db.sqlite`, 200);
      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/db.sqlite`, 200);

      // Assert that `setContents()` resolves.
      await storage.setContents(resource, SQLITE_FIXTURE);

      // Assert that the binary contents were uploaded.
      expect(
        new Uint8Array((await mock.callHistory.calls()[4]?.request?.arrayBuffer())!),
      ).toEqual(SQLITE_FIXTURE);

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(5);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('setContents(Selector (cached), Selector)', async () => {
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

      await storage.create(resource, SQLITE_FIXTURE);

      // Test ------------------------------------------------------------------

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/db.sqlite`, 200);
      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/db.sqlite`, 200);

      // Assert that `setContents()` resolves.
      await storage.setContents(resource, source);

      // Assert that a copy request was made.
      expect(
        mock.callHistory.calls()[4]?.request?.headers.get('x-amz-copy-source'),
      ).toEqual(`/${MOCK_S3_STORAGE.bucket}/${source.path}/db.sqlite`);

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(5);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('setContents(Selector (cached), Selector (cached))', async () => {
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

      await storage.create(source, SQLITE_FIXTURE);

      const resource = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/db.sqlite`, 404);
      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/db.sqlite`, 200);

      await storage.create(resource, SQLITE_FIXTURE);

      // Test ------------------------------------------------------------------

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/db.sqlite`, 200);
      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/db.sqlite`, 200);

      // Assert that `setContents()` resolves.
      await storage.setContents(resource, source);

      // Assert that the binary contents were uploaded.
      expect(
        new Uint8Array((await mock.callHistory.calls()[4]?.request?.arrayBuffer())!),
      ).toEqual(SQLITE_FIXTURE);

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(7);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('setContents(Selector (cached), Selector (non-existing))', async () => {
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

      await storage.create(resource, SQLITE_FIXTURE);

      // Test ------------------------------------------------------------------

      mock.headOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/db.sqlite`, 200);
      mock.putOnce(`${MOCK_S3_STORAGE.host}/${resource.path}/db.sqlite`, 404);

      // Assert that `setContents()` rejects with a `ResourceNotFoundError`.
      expect(storage.setContents(resource, source)).rejects.toThrow(
        ResourceNotFoundError,
      );

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(5);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('setContents(Selector (non-existing), ByteStream)', async () => {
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

      // Assert that `setContents()` rejects with a `ResourceNotFoundError`.
      expect(
        storage.setContents(resource, binaryToByteStream(SQLITE_FIXTURE)),
      ).rejects.toThrow(ResourceNotFoundError);

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(2);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('setContents(Selector (non-existing), Uint8Array)', async () => {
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

      // Assert that `setContents()` rejects with a `ResourceNotFoundError`.
      expect(storage.setContents(resource, SQLITE_FIXTURE)).rejects.toThrow(
        ResourceNotFoundError,
      );

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(2);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('setContents(Selector (non-existing), Selector)', async () => {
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

      // Assert that `setContents()` rejects with a `ResourceNotFoundError`.
      expect(storage.setContents(resource, source)).rejects.toThrow(
        ResourceNotFoundError,
      );

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(2);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('setContents(Selector (non-existing), Selector (cached))', async () => {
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

      await storage.create(source, SQLITE_FIXTURE);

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
      expect(mock.callHistory.calls()).toHaveLength(4);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });

  test('setContents(Selector (non-existing), Selector (non-existing))', async () => {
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

      // Assert that `setContents()` rejects with a `ResourceNotFoundError`.
      expect(storage.setContents(resource, source)).rejects.toThrow(
        ResourceNotFoundError,
      );

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(2);
    } finally {
      // Cleanup ---------------------------------------------------------------

      mock.hardReset();
    }
  });
});
