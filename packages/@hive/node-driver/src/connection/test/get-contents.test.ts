import { mkdir, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { SQLITE_FIXTURE } from '@hive/sdk/sqlite';
import { ByteStream, byteStreamToBinary } from '@hive/streams';
import { describe, expect, test } from 'vitest';
import { NodeDriver } from '@/index';

describe('NodeDatabaseConnection(contents: Uint8Array)', () => {
  test('getContents()', async () => {
    const driver = new NodeDriver();

    try {
      // Setup -----------------------------------------------------------------

      await driver.start();

      const db = await driver.open(SQLITE_FIXTURE);

      // Test ------------------------------------------------------------------

      // Assert that `getContents` resolves.
      const initialContents = await db.getContents();
      expect(initialContents).toBeInstanceOf(ByteStream);

      // Convert the `ByteStream` to a Uint8Array.
      const initial = await byteStreamToBinary(initialContents);

      // Assert that getContents() returns compacted data (4096 bytes).
      expect(initial.length).toEqual(4096);

      // Assert that the SQLite magic header is present (first bytes: "SQLite format 3").
      const header = new TextDecoder().decode(initial.slice(0, 15));
      expect(header).toBe('SQLite format 3');

      // Perform a write on the database.
      await db.query({
        statements: [
          { sql: 'CREATE TABLE samples (sample TEXT);', params: null, method: 'all' },
        ],
        mode: 'DEFERRED',
      });

      // Get fresh contents after the write.
      const updatedContents = await db.getContents();
      expect(updatedContents).toBeInstanceOf(ByteStream);

      const updated = await byteStreamToBinary(updatedContents);

      // Assert that the contents were updated.
      expect(updated).not.toEqual(initial);

      // Assert that the contents were updated.
      expect(initial).not.toEqual(updated);
    } finally {
      await driver.stop();
    }
  });
});

describe('NodeDatabaseConnection(contents: string)', () => {
  test('getContents()', async () => {
    const driver = new NodeDriver();

    const dir = resolve('.test', crypto.randomUUID());
    const path = resolve(dir, 'db.sqlite');

    const _tmpDir = resolve('.tmp');

    await mkdir(dir, { recursive: true });

    await writeFile(path, SQLITE_FIXTURE);

    try {
      // Setup -----------------------------------------------------------------

      await driver.start();

      const db = await driver.open(path);

      // Test ------------------------------------------------------------------

      // Assert that `getContents` resolves.
      const initialContents = await db.getContents();
      expect(initialContents).toBeInstanceOf(ByteStream);

      // Convert the `ByteStream` to a Uint8Array.
      const initial = await byteStreamToBinary(initialContents);

      // Assert that getContents() returns compacted data (4096 bytes).
      expect(initial.length).toEqual(4096);

      // Assert that the SQLite magic header is present (first bytes: "SQLite format 3").
      const header = new TextDecoder().decode(initial.slice(0, 15));
      expect(header).toBe('SQLite format 3');

      // Perform a write on the database.
      await db.query({
        statements: [
          { sql: 'CREATE TABLE samples (sample TEXT);', params: null, method: 'all' },
        ],
        mode: 'DEFERRED',
      });

      // Get fresh contents after the write.
      const updatedContents = await db.getContents();
      expect(updatedContents).toBeInstanceOf(ByteStream);

      const updated = await byteStreamToBinary(updatedContents);

      // Assert that the contents were updated.
      expect(updated).not.toEqual(initial);

      // Assert that the contents were updated.
      expect(initial).not.toEqual(updated);
    } finally {
      await driver.stop();

      await rm(dir, { recursive: true });
    }
  });
});
