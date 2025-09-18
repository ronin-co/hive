import { describe, expect, test } from 'bun:test';
import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { BunDriver } from '@hive/bun-driver';
import { Database } from '@hive/sdk/database';
import { ResourceExistsError, ResourceNotFoundError } from '@hive/sdk/errors';
import { EventEmitter, type EventMap } from '@hive/sdk/events';
import { Namespace } from '@hive/sdk/namespace';
import { Selector } from '@hive/sdk/selector';
import { SQLITE_FIXTURE } from '@hive/sdk/sqlite';
import { binaryToByteStream } from '@hive/streams';
import { sleep } from 'bun';
import { XMLBuilder } from 'fast-xml-parser';
import mock from 'fetch-mock';
import { S3Storage } from '@/index';
import type { S3ClientConfig } from '@/s3-client';

const MOCK_S3_STORAGE = {
  host: 'https://s3.acme.co/state',
  bucket: 'state',
  accessKeyId: crypto.randomUUID(),
  secretAccessKey: crypto.randomUUID(),
} satisfies S3ClientConfig;

describe('S3Storage', () => {
  test('create(Database, { contents: ByteStream })', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        dir,
        s3: MOCK_S3_STORAGE,
      });

      mock.getOnce(`${MOCK_S3_STORAGE.host}/index.sqlite`, 404);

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

      mock.putOnce(`${MOCK_S3_STORAGE.host}/index.sqlite`, 200);

      await storage.start({ driver, events });

      // Test ------------------------------------------------------------------

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/metadata.json`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, 200);

      // Assert that `create` resolves.
      const { resource, metadata } = await storage.create(selector, {
        contents: binaryToByteStream(SQLITE_FIXTURE),
      });

      // Assert that the expected resource is returned.
      expect(resource).toBeInstanceOf(Database);

      // Assert that the expected Metadata is returned.
      expect(metadata).toEqual({
        key: selector.key,
        type: selector.type,
        parent: null,
        size: expect.any(Number),
        indexedAt: expect.any(Date),
        createdAt: expect.any(Date),
        modifiedAt: null,
        scheduledAt: expect.any(Date),
        synchronizedAt: null,
      });

      // Assert that the Resource is scheduled for synchronization.
      // @ts-expect-error - Explicitly accessing private property.
      expect(storage.scheduled.has(selector.key)).toBe(true);

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(4);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      await rm(dir, { recursive: true });

      mock.hardReset();
    }
  });

  test('create(Database, { contents: Uint8Array })', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        dir,
        s3: MOCK_S3_STORAGE,
      });

      mock.getOnce(`${MOCK_S3_STORAGE.host}/index.sqlite`, 404);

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

      mock.putOnce(`${MOCK_S3_STORAGE.host}/index.sqlite`, 200);

      await storage.start({ driver, events });

      // Test ------------------------------------------------------------------

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `create` resolves.
      const { resource, metadata } = await storage.create(selector, {
        contents: SQLITE_FIXTURE,
      });

      // Assert that `create` resolves a Database.
      expect(resource).toBeInstanceOf(Database);

      // Assert that the expected metadata is returned.
      expect(metadata).toEqual({
        key: selector.key,
        type: selector.type,
        parent: null,
        size: expect.any(Number),
        indexedAt: expect.any(Date),
        createdAt: expect.any(Date),
        modifiedAt: null,
        scheduledAt: expect.any(Date),
        synchronizedAt: null,
      });

      // Assert that the Resource is scheduled for synchronization.
      // @ts-expect-error - Explicitly accessing private property.
      expect(storage.scheduled.has(selector.key)).toBe(true);

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(4);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      await rm(dir, { recursive: true });

      mock.hardReset();
    }
  });

  test('create(Database, { contents: Database (cached) })', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        dir,
        s3: MOCK_S3_STORAGE,
      });

      mock.getOnce(`${MOCK_S3_STORAGE.host}/index.sqlite`, 404);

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

      mock.putOnce(`${MOCK_S3_STORAGE.host}/index.sqlite`, 200);

      await storage.start({ driver, events });

      // Test ------------------------------------------------------------------

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await storage.create(source, {
        contents: binaryToByteStream(SQLITE_FIXTURE),
      });

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `create` resolves.
      const { resource, metadata } = await storage.create(selector, {
        contents: source,
      });

      // Assert that the expected resource is returned.

      expect(resource).toBeInstanceOf(Database);

      // Assert that the expected metadata is returned.
      expect(metadata).toEqual({
        key: selector.key,
        type: selector.type,
        parent: null,
        size: expect.any(Number),
        indexedAt: expect.any(Date),
        createdAt: expect.any(Date),
        modifiedAt: null,
        scheduledAt: expect.any(Date),
        synchronizedAt: null,
      });

      // Assert that the Resource is scheduled for synchronization.
      // @ts-expect-error - Explicitly accessing private property.
      expect(storage.scheduled.has(selector.key)).toBe(true);

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(4);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      await rm(dir, { recursive: true });

      mock.hardReset();
    }
  });

  test('create(Database, { contents: Database (remote) })', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        dir,
        s3: MOCK_S3_STORAGE,
      });

      mock.getOnce(`${MOCK_S3_STORAGE.host}/index.sqlite`, 404);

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

      mock.putOnce(`${MOCK_S3_STORAGE.host}/index.sqlite`, 200);

      await storage.start({ driver, events });

      // Test ------------------------------------------------------------------

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${source.path}/metadata.json`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${source.path}/db.sqlite`, 200);

      await storage.create(source, {
        contents: binaryToByteStream(SQLITE_FIXTURE),
      });

      // Free the Resource, removing its locally cached state.
      await storage.free(source);

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/metadata.json`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${selector.path}/db.sqlite`, 200);

      // Assert that `create` resolves.
      const { resource, metadata } = await storage.create(selector, {
        contents: source,
      });

      // Assert that the expected resource is returned.
      expect(resource).toBeInstanceOf(Database);

      // Assert that the expected metadata is returned.
      expect(metadata).toEqual({
        key: selector.key,
        type: selector.type,
        parent: null,
        size: expect.any(Number),
        indexedAt: expect.any(Date),
        createdAt: expect.any(Date),
        modifiedAt: null,
        scheduledAt: null,
        synchronizedAt: null,
      });

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(8);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      await rm(dir, { recursive: true });

      mock.hardReset();
    }
  });

  test('create(Database, { contents: Database (missing) })', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        dir,
        s3: MOCK_S3_STORAGE,
      });

      mock.getOnce(`${MOCK_S3_STORAGE.host}/index.sqlite`, 404);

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

      mock.putOnce(`${MOCK_S3_STORAGE.host}/index.sqlite`, 200);

      await storage.start({ driver, events });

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
        }),
      ).rejects.toThrow(ResourceNotFoundError);

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(4);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      await rm(dir, { recursive: true });

      mock.hardReset();
    }
  });

  test('create(Database (exists), { contents: ByteStream })', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        dir,
        s3: MOCK_S3_STORAGE,
      });

      mock.getOnce(`${MOCK_S3_STORAGE.host}/index.sqlite`, 404);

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

      mock.putOnce(`${MOCK_S3_STORAGE.host}/index.sqlite`, 200);

      await storage.start({ driver, events });

      // Test ------------------------------------------------------------------

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await storage.create(selector);

      // Assert that `create` rejects with a `ResourceExistsError`.
      expect(
        storage.create(selector, {
          contents: binaryToByteStream(SQLITE_FIXTURE),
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

  test('create(Database (exists), { contents: Uint8Array })', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        s3: MOCK_S3_STORAGE,
        dir,
      });

      mock.getOnce(`${MOCK_S3_STORAGE.host}/index.sqlite`, 404);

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

      mock.putOnce(`${MOCK_S3_STORAGE.host}/index.sqlite`, 200);

      await storage.start({ driver, events });

      // Test ------------------------------------------------------------------

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await storage.create(selector);

      // Assert that `create` rejects with a `ResourceExistsError`.
      expect(
        storage.create(selector, {
          contents: SQLITE_FIXTURE,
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

  test('create(Database (exists), { contents: Database (cached) })', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        dir,
        s3: MOCK_S3_STORAGE,
      });

      mock.getOnce(`${MOCK_S3_STORAGE.host}/index.sqlite`, 404);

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

      mock.putOnce(`${MOCK_S3_STORAGE.host}/index.sqlite`, 200);

      await storage.start({ driver, events });

      // Test ------------------------------------------------------------------

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await storage.create(source, {
        contents: binaryToByteStream(SQLITE_FIXTURE),
      });

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await storage.create(selector);

      // Assert that `create` rejects with a `ResourceExistsError`.
      expect(
        storage.create(selector, {
          contents: source,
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

  test('create(Database (exists), { contents: Database (remote) })', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        dir,
        s3: MOCK_S3_STORAGE,
      });

      mock.getOnce(`${MOCK_S3_STORAGE.host}/index.sqlite`, 404);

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

      mock.putOnce(`${MOCK_S3_STORAGE.host}/index.sqlite`, 200);

      await storage.start({ driver, events });

      // Test ------------------------------------------------------------------

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${source.path}/metadata.json`, 200);

      mock.putOnce(`${MOCK_S3_STORAGE.host}/${source.path}/db.sqlite`, 200);

      await storage.create(source, {
        contents: binaryToByteStream(SQLITE_FIXTURE),
      });

      // Free the Resource, removing its locally cached state.
      await storage.free(source);

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await storage.create(selector);

      // Assert that `create` rejects with a `ResourceExistsError`.
      expect(
        storage.create(selector, {
          contents: source,
        }),
      ).rejects.toThrow(ResourceExistsError);

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(6);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      await rm(dir, { recursive: true });

      mock.hardReset();
    }
  });

  test('create(Database (exists), { contents: Database (missing) })', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        dir,
        s3: MOCK_S3_STORAGE,
      });

      mock.getOnce(`${MOCK_S3_STORAGE.host}/index.sqlite`, 404);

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

      mock.putOnce(`${MOCK_S3_STORAGE.host}/index.sqlite`, 200);

      await storage.start({ driver, events });

      // Test ------------------------------------------------------------------

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await storage.create(selector);

      // Assert that `create` rejects with a `ResourceExistsError`.
      expect(
        storage.create(selector, {
          contents: source,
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

  test('create(Database (missing parent), { contents: ByteStream })', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        dir,
        s3: MOCK_S3_STORAGE,
      });

      mock.getOnce(`${MOCK_S3_STORAGE.host}/index.sqlite`, 404);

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

      mock.putOnce(`${MOCK_S3_STORAGE.host}/index.sqlite`, 200);

      await storage.start({ driver, events });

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
        }),
      ).rejects.toThrow(ResourceNotFoundError);

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(4);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      await rm(dir, { recursive: true });

      mock.hardReset();
    }
  });

  test('create(Database (missing parent), { contents: Uint8Array })', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        dir,
        s3: MOCK_S3_STORAGE,
      });

      mock.getOnce(`${MOCK_S3_STORAGE.host}/index.sqlite`, 404);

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

      mock.putOnce(`${MOCK_S3_STORAGE.host}/index.sqlite`, 200);

      await storage.start({ driver, events });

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
        }),
      ).rejects.toThrow(ResourceNotFoundError);

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(4);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      await rm(dir, { recursive: true });

      mock.hardReset();
    }
  });

  test('create(Database (missing parent), { contents: Database (cached) })', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        s3: MOCK_S3_STORAGE,
        dir,
      });

      mock.getOnce(`${MOCK_S3_STORAGE.host}/index.sqlite`, 404);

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

      mock.putOnce(`${MOCK_S3_STORAGE.host}/index.sqlite`, 200);

      await storage.start({ driver, events });

      // Test ------------------------------------------------------------------

      const parent = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await storage.create(source, {
        contents: binaryToByteStream(SQLITE_FIXTURE),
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
        }),
      ).rejects.toThrow(ResourceNotFoundError);

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(4);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      await rm(dir, { recursive: true });

      mock.hardReset();
    }
  });

  test('create(Database (missing parent), { contents: Database (remote) })', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        dir,
        s3: MOCK_S3_STORAGE,
      });

      mock.getOnce(`${MOCK_S3_STORAGE.host}/index.sqlite`, 404);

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

      mock.putOnce(`${MOCK_S3_STORAGE.host}/index.sqlite`, 200);

      await storage.start({ driver, events });

      // Test ------------------------------------------------------------------

      const parent = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await storage.create(source, {
        contents: binaryToByteStream(SQLITE_FIXTURE),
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
        }),
      ).rejects.toThrow(ResourceNotFoundError);

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(6);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      await rm(dir, { recursive: true });

      mock.hardReset();
    }
  });

  test('create(Database (missing parent), { contents: Database (missing) })', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        dir,
        s3: MOCK_S3_STORAGE,
      });

      mock.getOnce(`${MOCK_S3_STORAGE.host}/index.sqlite`, 404);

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

      mock.putOnce(`${MOCK_S3_STORAGE.host}/index.sqlite`, 200);

      await storage.start({ driver, events });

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
        }),
      ).rejects.toThrow(ResourceNotFoundError);

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(4);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      await rm(dir, { recursive: true });

      mock.hardReset();
    }
  });

  test('create(Namespace)', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        dir,
        s3: MOCK_S3_STORAGE,
      });

      mock.getOnce(`${MOCK_S3_STORAGE.host}/index.sqlite`, 404);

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

      mock.putOnce(`${MOCK_S3_STORAGE.host}/index.sqlite`, 200);

      await storage.start({ driver, events });

      // Test ------------------------------------------------------------------

      const selector = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      // Assert that `create` resolves.
      const { resource, metadata } = await storage.create(selector);

      // Assert that `create` resolves a Namespace.
      expect(resource).toBeInstanceOf(Namespace);

      // Assert that the expected metadata is returned.
      expect(metadata).toEqual({
        key: selector.key,
        type: selector.type,
        parent: null,
        indexedAt: expect.any(Date),
        createdAt: expect.any(Date),
        modifiedAt: null,
        scheduledAt: expect.any(Date),
        synchronizedAt: null,
      });

      // Assert that the Resource is scheduled for synchronization.
      // @ts-expect-error - Explicitly accessing private property.
      expect(storage.scheduled.has(selector.key)).toBe(true);

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(4);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      await rm(dir, { recursive: true });

      mock.hardReset();
    }
  });

  test('create(Namespace (exists))', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        dir,
        s3: MOCK_S3_STORAGE,
      });

      mock.getOnce(`${MOCK_S3_STORAGE.host}/index.sqlite`, 404);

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

      mock.putOnce(`${MOCK_S3_STORAGE.host}/index.sqlite`, 200);

      await storage.start({ driver, events });

      // Test ------------------------------------------------------------------

      const selector = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      await storage.create(selector);

      // Assert that `create` rejects with a `ResourceExistsError`.
      expect(storage.create(selector)).rejects.toThrow(ResourceExistsError);

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(4);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      await rm(dir, { recursive: true });

      mock.hardReset();
    }
  });

  test('create(Namespace (missing parent))', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    try {
      // Setup -----------------------------------------------------------------

      mock.mockGlobal();

      const storage = new S3Storage({
        dir,
        s3: MOCK_S3_STORAGE,
      });

      mock.getOnce(`${MOCK_S3_STORAGE.host}/index.sqlite`, 404);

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

      mock.putOnce(`${MOCK_S3_STORAGE.host}/index.sqlite`, 200);

      await storage.start({ driver, events });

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
      expect(storage.create(selector)).rejects.toThrow(ResourceNotFoundError);

      // Assert that the correct requests were made.
      expect(mock.callHistory.calls()).toHaveLength(4);
    } finally {
      // Cleanup ---------------------------------------------------------------

      await sleep(5);

      mock.hardReset();
    }
  });
});
