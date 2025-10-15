import { describe, expect, test } from 'bun:test';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { COMPCATED_SQLITE_FIXTURE, SQLITE_FIXTURE } from '@hive/sdk/sqlite';
import { ByteStream, byteStreamToBinary } from '@hive/streams';
import { BunDriver } from '@/index';

describe('BunDatabaseConnection(contents: Uint8Array)', () => {
  test('getContents()', async () => {
    const driver = new BunDriver();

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

      // Assert that the SQLite header matches.
      expect(initial.slice(0, 16)).toEqual(COMPCATED_SQLITE_FIXTURE.slice(0, 16));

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

      // Assert that the SQLite header matches.
      expect(updated.slice(0, 16)).toEqual(COMPCATED_SQLITE_FIXTURE.slice(0, 16));

      // Assert that the contents were updated.
      expect(initial).not.toEqual(updated);
    } finally {
      await driver.stop();
    }
  });
});

describe('BunDatabaseConnection(contents: string)', () => {
  test('getContents()', async () => {
    const driver = new BunDriver();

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

      // Assert that the SQLite header matches.
      expect(initial.slice(0, 16)).toEqual(COMPCATED_SQLITE_FIXTURE.slice(0, 16));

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

      // Assert that the SQLite header matches.
      expect(updated.slice(0, 16)).toEqual(COMPCATED_SQLITE_FIXTURE.slice(0, 16));

      // Assert that the contents were updated.
      expect(initial).not.toEqual(updated);
    } finally {
      await driver.stop();

      await rm(dir, { recursive: true });
    }
  });
});
