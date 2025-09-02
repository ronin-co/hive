import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@hive/bun-driver';
import { Database } from '@hive/sdk/database';
import { ResourceExistsError, ResourceNotFoundError } from '@hive/sdk/errors';
import { Namespace } from '@hive/sdk/namespace';
import { Selector } from '@hive/sdk/selector';
import { SQLITE_FIXTURE } from '@hive/sdk/sqlite';
import { binaryToByteStream } from '@hive/streams';
import { sleep } from 'bun';
import mock from 'fetch-mock';
import { S3Storage } from '@/index';
import type { S3ClientConfig } from '@/s3-client';
import { resolve } from 'node:path';
import { rm } from 'node:fs/promises';
import { XMLBuilder } from 'fast-xml-parser';

const MOCK_S3_STORAGE = {
  host: 'https://s3.acme.co/state',
  bucket: 'state',
  accessKeyId: crypto.randomUUID(),
  secretAccessKey: crypto.randomUUID(),
} satisfies S3ClientConfig;

describe('S3Storage', () => {
  test.only('create(Database, { contents: ByteStream })', async () => {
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

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/metadata.json`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, 200);

      // Assert that `create` resolves a Database.
      expect(
        await storage.create(selector, {
          contents: binaryToByteStream(SQLITE_FIXTURE),
          metadata: null,
        }),
      ).toBeInstanceOf(Database);

      // Assert that the expected metadata is returned.
      expect(await storage.getMetadata(selector)).toEqual({
        createdAt: expect.any(Date),
        updatedAt: null,
        size: expect.any(Number),
      });

      const req = [
        mock.callHistory.calls()[3]?.request,
        mock.callHistory.calls()[4]?.request,
      ].find((req) => req?.url.includes('db.sqlite'))!;

      // Assert that the expected contents were uploaded.
      expect(new Uint8Array((await req.arrayBuffer())!)).toEqual(SQLITE_FIXTURE);

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(5);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      await rm(dir, { recursive: true });

      mock.hardReset();
    }
  });

  test.only('create(Database, { contents: Uint8Array })', async () => {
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

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/metadata.json`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, 200);

      // Assert that `create` resolves a Database.
      expect(
        await storage.create(selector, {
          contents: SQLITE_FIXTURE,
          metadata: null,
        }),
      ).toBeInstanceOf(Database);

      // Assert that the expected metadata is returned.
      expect(await storage.getMetadata(selector)).toEqual({
        createdAt: expect.any(Date),
        updatedAt: null,
        size: expect.any(Number),
      });

      const req = [
        mock.callHistory.calls()[3]?.request,
        mock.callHistory.calls()[4]?.request,
      ].find((req) => req?.url.includes('db.sqlite'))!;

      // Assert that the expected contents were uploaded.
      expect(new Uint8Array((await req.arrayBuffer())!)).toEqual(SQLITE_FIXTURE);

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(5);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      await rm(dir, { recursive: true });

      mock.hardReset();
    }
  });

  test.only('create(Database, { contents: Database (cached) })', async () => {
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

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${source.path}/metadata.json`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${source.path}/db.sqlite`, 200);

      await storage.create(source, {
        contents: binaryToByteStream(SQLITE_FIXTURE),
        metadata: {
          createdAt: new Date().toISOString(),
        },
      });

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/metadata.json`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, 200);

      // Assert that `create` resolves a Database.
      expect(
        await storage.create(selector, {
          contents: source,
          metadata: null,
        }),
      ).toBeInstanceOf(Database);

      // Assert that the expected metadata is returned.
      expect(await storage.getMetadata(selector)).toEqual({
        createdAt: expect.any(Date),
        updatedAt: null,
        size: expect.any(Number),
      });

      const req = [
        mock.callHistory.calls()[5]?.request,
        mock.callHistory.calls()[6]?.request,
      ].find((req) => req?.url.includes('db.sqlite'))!;

      // Assert that the expected contents were uploaded.
      expect(new Uint8Array((await req.arrayBuffer())!)).toEqual(SQLITE_FIXTURE);

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(7);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      await rm(dir, { recursive: true });

      mock.hardReset();
    }
  });

  test.only('create(Database, { contents: Database (remote) })', async () => {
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

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${source.path}/metadata.json`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${source.path}/db.sqlite`, 200);

      await storage.create(source, {
        contents: binaryToByteStream(SQLITE_FIXTURE),
        metadata: {
          createdAt: new Date().toISOString(),
        },
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${source.path}/metadata.json`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${source.path}/db.sqlite`, 200);

      // Free the Resource, removing its locally cached state.
      await storage.free(source);

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/metadata.json`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, 200);

      // Assert that `create` resolves a Database.
      expect(
        await storage.create(selector, {
          contents: source,
          metadata: null,
        }),
      ).toBeInstanceOf(Database);

      // Assert that the expected metadata is returned.
      expect(await storage.getMetadata(selector)).toEqual({
        createdAt: expect.any(Date),
        updatedAt: null,
        size: expect.any(Number),
      });

      const req = [
        mock.callHistory.calls()[7]?.request,
        mock.callHistory.calls()[8]?.request,
      ].find((req) => req?.url.includes('db.sqlite'))!;

      // Assert that a copy request was made.
      expect(req?.headers.get('x-amz-copy-source')).toEqual(
        `/${MOCK_S3_STORAGE.bucket}/${source.path}/db.sqlite`,
      );

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(9);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      await rm(dir, { recursive: true });

      mock.hardReset();
    }
  });

  test.only('create(Database, { contents: Database (missing) })', async () => {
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

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `create` rejects with a `ResourceNotFoundError`.
      expect(
        storage.create(selector, {
          contents: source,
          metadata: null,
        }),
      ).rejects.toThrow(ResourceNotFoundError);

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(3);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      await rm(dir, { recursive: true });

      mock.hardReset();
    }
  });

  test.only('create(Database (exists), { contents: ByteStream })', async () => {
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

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/metadata.json`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, 200);

      // Assert that `create` resolves a Database.
      expect(
        await storage.create(selector, {
          contents: binaryToByteStream(SQLITE_FIXTURE),
          metadata: null,
        }),
      ).toBeInstanceOf(Database);

      // Assert that `create` rejects with a `ResourceExistsError`.
      expect(
        storage.create(selector, {
          contents: binaryToByteStream(SQLITE_FIXTURE),
          metadata: null,
        }),
      ).rejects.toThrow(ResourceExistsError);

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(5);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      await rm(dir, { recursive: true });

      mock.hardReset();
    }
  });

  test.only('create(Database (exists), { contents: Uint8Array })', async () => {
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

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/metadata.json`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, 200);

      // Assert that `create` resolves a Database.
      expect(
        await storage.create(selector, {
          contents: SQLITE_FIXTURE,
          metadata: null,
        }),
      ).toBeInstanceOf(Database);

      // Assert that `create` rejects with a `ResourceExistsError`.
      expect(
        storage.create(selector, {
          contents: SQLITE_FIXTURE,
          metadata: null,
        }),
      ).rejects.toThrow(ResourceExistsError);

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(5);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      await rm(dir, { recursive: true });

      mock.hardReset();
    }
  });

  test.only('create(Database (exists), { contents: Database (cached) })', async () => {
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

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${source.path}/metadata.json`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${source.path}/db.sqlite`, 200);

      await storage.create(source, {
        contents: binaryToByteStream(SQLITE_FIXTURE),
        metadata: {
          createdAt: new Date().toISOString(),
        },
      });

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/metadata.json`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, 200);

      // Assert that `create` resolves a Database.
      expect(
        await storage.create(selector, {
          contents: source,
          metadata: null,
        }),
      ).toBeInstanceOf(Database);

      // Assert that `create` rejects with a `ResourceExistsError`.
      expect(
        storage.create(selector, {
          contents: source,
          metadata: null,
        }),
      ).rejects.toThrow(ResourceExistsError);

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(7);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      await rm(dir, { recursive: true });

      mock.hardReset();
    }
  });

  test.only('create(Database (exists), { contents: Database (remote) })', async () => {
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

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${source.path}/metadata.json`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${source.path}/db.sqlite`, 200);

      await storage.create(source, {
        contents: binaryToByteStream(SQLITE_FIXTURE),
        metadata: {
          createdAt: new Date().toISOString(),
        },
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${source.path}/metadata.json`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${source.path}/db.sqlite`, 200);

      // Free the Resource, removing its locally cached state.
      await storage.free(source);

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/metadata.json`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, 200);

      // Assert that `create` resolves a Database.
      expect(
        await storage.create(selector, {
          contents: source,
          metadata: null,
        }),
      ).toBeInstanceOf(Database);

      // Assert that `create` rejects with a `ResourceExistsError`.
      expect(
        storage.create(selector, {
          contents: source,
          metadata: null,
        }),
      ).rejects.toThrow(ResourceExistsError);

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(9);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      await rm(dir, { recursive: true });

      mock.hardReset();
    }
  });

  test.only('create(Database (exists), { contents: Database (missing) })', async () => {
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

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/metadata.json`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, 200);

      await storage.create(selector, {
        contents: binaryToByteStream(SQLITE_FIXTURE),
        metadata: {
          createdAt: new Date().toISOString(),
        },
      });

      // Assert that `create` rejects with a `ResourceExistsError`.
      expect(
        storage.create(selector, {
          contents: source,
          metadata: null,
        }),
      ).rejects.toThrow(ResourceExistsError);

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(5);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      await rm(dir, { recursive: true });

      mock.hardReset();
    }
  });

  test.only('create(Database (missing parent), { contents: ByteStream })', async () => {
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

      const selector = new Selector({
        parent,
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `create` rejects with a `ResourceNotFoundError`.
      expect(
        storage.create(selector, {
          contents: binaryToByteStream(SQLITE_FIXTURE),
          metadata: null,
        }),
      ).rejects.toThrow(ResourceNotFoundError);

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(3);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      await rm(dir, { recursive: true });

      mock.hardReset();
    }
  });

  test.only('create(Database (missing parent), { contents: Uint8Array })', async () => {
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

      const selector = new Selector({
        parent,
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `create` rejects with a `ResourceNotFoundError`.
      expect(
        storage.create(selector, {
          contents: SQLITE_FIXTURE,
          metadata: null,
        }),
      ).rejects.toThrow(ResourceNotFoundError);

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(3);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      await rm(dir, { recursive: true });

      mock.hardReset();
    }
  });

  test.only('create(Database (missing parent), { contents: Database (cached) })', async () => {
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

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${source.path}/metadata.json`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${source.path}/db.sqlite`, 200);

      await storage.create(source, {
        contents: binaryToByteStream(SQLITE_FIXTURE),
        metadata: {
          createdAt: new Date().toISOString(),
        },
      });

      const selector = new Selector({
        parent,
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `create` rejects with a `ResourceNotFoundError`.
      expect(
        storage.create(selector, {
          contents: source,
          metadata: null,
        }),
      ).rejects.toThrow(ResourceNotFoundError);

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(5);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      await rm(dir, { recursive: true });

      mock.hardReset();
    }
  });

  test.only('create(Database (missing parent), { contents: Database (remote) })', async () => {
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

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${source.path}/metadata.json`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${source.path}/db.sqlite`, 200);

      await storage.create(source, {
        contents: binaryToByteStream(SQLITE_FIXTURE),
        metadata: {
          createdAt: new Date().toISOString(),
        },
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${source.path}/metadata.json`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${source.path}/db.sqlite`, 200);

      // Free the Resource, removing its locally cached state.
      await storage.free(source);

      const selector = new Selector({
        parent,
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `create` rejects with a `ResourceNotFoundError`.
      expect(
        storage.create(selector, {
          contents: source,
          metadata: null,
        }),
      ).rejects.toThrow(ResourceNotFoundError);

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(7);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      await rm(dir, { recursive: true });

      mock.hardReset();
    }
  });

  test.only('create(Database (missing parent), { contents: Database (missing) })', async () => {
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

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      const selector = new Selector({
        parent,
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `create` rejects with a `ResourceNotFoundError`.
      expect(
        storage.create(selector, {
          contents: source,
          metadata: null,
        }),
      ).rejects.toThrow(ResourceNotFoundError);

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(3);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      await rm(dir, { recursive: true });

      mock.hardReset();
    }
  });

  test.only('create(Namespace)', async () => {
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

      const selector = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/metadata.json`, 200);

      // Assert that `create` resolves a Namespace.
      expect(
        await storage.create(selector, {
          metadata: null,
        }),
      ).toBeInstanceOf(Namespace);

      // Assert that the expected metadata is returned.
      expect(await storage.getMetadata(selector)).toEqual({
        createdAt: expect.any(Date),
        updatedAt: null,
      });

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(4);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      await rm(dir, { recursive: true });

      mock.hardReset();
    }
  });

  test.only('create(Namespace (exists))', async () => {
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

      const selector = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/metadata.json`, 200);

      await storage.create(selector);

      // Assert that `create` rejects with a `ResourceExistsError`.
      expect(
        storage.create(selector, {
          metadata: null,
        }),
      ).rejects.toThrow(ResourceExistsError);

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(4);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      await rm(dir, { recursive: true });

      mock.hardReset();
    }
  });

  test.only('create(Namespace (missing parent))', async () => {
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

      const selector = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
        parent,
      });

      // Assert that `create` rejects with a `ResourceNotFoundError`.
      expect(
        storage.create(selector, {
          metadata: null,
        }),
      ).rejects.toThrow(ResourceNotFoundError);

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(3);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });
});
