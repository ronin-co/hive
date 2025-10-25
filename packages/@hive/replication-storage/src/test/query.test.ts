import { describe, expect, test } from 'bun:test';
import { exists, rm } from 'node:fs/promises';
import { resolve as resolvePath } from 'node:path';
import { api } from '@hive/api';
import { BunDriver } from '@hive/bun-driver';
import { Hive } from '@hive/hive';
import { MemoryStorage } from '@hive/memory-storage';
import { ResourceNotFoundError } from '@hive/sdk/errors';
import { Selector } from '@hive/sdk/selector';
import { getCompactedFixture } from '@hive/sdk/test-fixtures';
import { Server } from '@hive/server';
import { byteStreamToBinary } from '@hive/streams';
import { sleep } from 'bun';
import getPort from 'get-port';
import { ReplicationStorage } from '@/index';
import { ARTIFICIAL_DELAY } from './integration/lib/util';

describe('ReplicationStorage()', () => {
  test('query(Database, Transaction (read))', async () => {
    // Setup -----------------------------------------------------------------
    const tmpDir = resolvePath('.test', crypto.randomUUID());

    const port = await getPort();

    const remote = await new Hive({
      driver: new BunDriver(),
      storage: new MemoryStorage(),
    }).start();

    const server = await new Server({
      port,
      storage: remote.storage,
      events: remote.events,
      route: (router) => router.route('/api', api()),
    }).start();

    const local = await new Hive<ReplicationStorage>({
      driver: new BunDriver(),
      storage: new ReplicationStorage({
        remote: `http://localhost:${port}/api`,
        dir: tmpDir,
      }),
    }).start();

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await remote.storage.create(selector);

    await sleep(ARTIFICIAL_DELAY);

    try {
      // Test ------------------------------------------------------------------

      // Assert that `query` resolves.
      expect(
        await local.storage.query(selector, {
          mode: 'DEFERRED',
          statements: [
            {
              sql: 'SELECT 1',
              params: null,
              method: 'all',
            },
          ],
        }),
      ).toEqual([
        {
          statement: { sql: 'SELECT 1', params: null, method: 'all' },
          rows: [{ 1: 1 }],
        },
      ]);

      await sleep(ARTIFICIAL_DELAY);

      // Assert that the Resource has not been modified.
      expect(await local.storage.getMetadata(selector)).toEqual({
        key: selector.key,
        type: 'database',
        parent: null,
        size: expect.any(Number),
        indexedAt: expect.any(Date),
        createdAt: expect.any(Date),
        modifiedAt: expect.any(Date),
      });

      // Assert that the Resource has been replicated.
      expect(await exists(resolvePath(tmpDir, selector.path))).toEqual(true);

      await sleep(ARTIFICIAL_DELAY);

      // Assert that the replicated Resource contains expected contents.
      expect(
        await local.storage
          .getContents(selector)
          .then(({ contents }) => byteStreamToBinary(contents)),
      ).toEqual(await getCompactedFixture());
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();

      await rm(tmpDir, { recursive: true }).catch((err) => {
        if (err.code === 'ENOENT') return;
      });
    }
  });

  test('query(Database, Transaction (write))', async () => {
    // Setup -----------------------------------------------------------------
    const tmpDir = resolvePath('.test', crypto.randomUUID());

    const port = await getPort();

    const remote = await new Hive({
      driver: new BunDriver(),
      storage: new MemoryStorage(),
    }).start();

    const server = await new Server({
      port,
      storage: remote.storage,
      events: remote.events,
      route: (router) => router.route('/api', api()),
    }).start();

    const local = await new Hive<ReplicationStorage>({
      driver: new BunDriver(),
      storage: new ReplicationStorage({
        remote: `http://localhost:${port}/api`,
        dir: tmpDir,
      }),
    }).start();

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await remote.storage.create(selector);

    await sleep(ARTIFICIAL_DELAY);

    try {
      // Test ------------------------------------------------------------------

      // Assert that `query` returns the expected results.
      expect(
        await local.storage.query(selector, {
          mode: 'DEFERRED',
          statements: [
            {
              sql: 'CREATE TABLE samples (sample TEXT);',
              params: null,
              method: 'all',
            },
          ],
        }),
      ).toEqual([
        {
          statement: {
            sql: 'CREATE TABLE samples (sample TEXT);',
            params: null,
            method: 'all',
          },
          rows: [],
        },
      ]);

      await sleep(ARTIFICIAL_DELAY);

      // Assert that the Resource has been modified.
      expect(await local.storage.getMetadata(selector)).toEqual({
        key: selector.key,
        type: 'database',
        parent: null,
        size: expect.any(Number),
        indexedAt: expect.any(Date),
        createdAt: expect.any(Date),
        modifiedAt: expect.any(Date),
      });

      // Assert that the Resource has been replicated.
      expect(await exists(resolvePath(tmpDir, selector.path))).toEqual(true);

      // Assert that the replicated Resource contains expected contents.
      expect(
        await local.storage
          .getContents(selector)
          .then(({ contents }) => byteStreamToBinary(contents)),
      ).not.toEqual(await getCompactedFixture());
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();

      await rm(tmpDir, { recursive: true }).catch((err) => {
        if (err.code === 'ENOENT') return;
      });
    }
  });

  test('query(Database (missing), Transaction (read))', async () => {
    // Setup -----------------------------------------------------------------
    const tmpDir = resolvePath('.test', crypto.randomUUID());

    const port = await getPort();

    const remote = await new Hive({
      driver: new BunDriver(),
      storage: new MemoryStorage(),
    }).start();

    const server = await new Server({
      port,
      storage: remote.storage,
      events: remote.events,
      route: (router) => router.route('/api', api()),
    }).start();

    const local = await new Hive<ReplicationStorage>({
      driver: new BunDriver(),
      storage: new ReplicationStorage({
        remote: `http://localhost:${port}/api`,
        dir: tmpDir,
      }),
    }).start();

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `query` rejects with a `ResourceNotFoundError`.
      expect(
        local.storage.query(selector, {
          mode: 'DEFERRED',
          statements: [{ sql: 'SELECT 1', params: null, method: 'all' }],
        }),
      ).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();

      await rm(tmpDir, { recursive: true }).catch((err) => {
        if (err.code === 'ENOENT') return;
      });
    }
  });

  test('query(Database (missing), Transaction (write))', async () => {
    // Setup -----------------------------------------------------------------
    const tmpDir = resolvePath('.test', crypto.randomUUID());

    const port = await getPort();

    const remote = await new Hive({
      driver: new BunDriver(),
      storage: new MemoryStorage(),
    }).start();

    const server = await new Server({
      port,
      storage: remote.storage,
      events: remote.events,
      route: (router) => router.route('/api', api()),
    }).start();

    const local = await new Hive<ReplicationStorage>({
      driver: new BunDriver(),
      storage: new ReplicationStorage({
        remote: `http://localhost:${port}/api`,
        dir: tmpDir,
      }),
    }).start();

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `query` rejects with a `ResourceNotFoundError`.
      expect(
        local.storage.query(selector, {
          mode: 'DEFERRED',
          statements: [
            { sql: 'CREATE TABLE samples (sample TEXT);', params: null, method: 'all' },
          ],
        }),
      ).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();

      await rm(tmpDir, { recursive: true }).catch((err) => {
        if (err.code === 'ENOENT') return;
      });
    }
  });
});
