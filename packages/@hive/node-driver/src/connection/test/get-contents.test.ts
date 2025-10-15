import { describe, expect, test } from 'vitest';
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { COMPCATED_SQLITE_FIXTURE, SQLITE_FIXTURE } from '@hive/sdk/sqlite';
import { ByteStream, byteStreamToBinary } from '@hive/streams';
import { NodeDriver } from '@/index';

export const ARTIFICIAL_DELAY = 'GITHUB_ACTIONS' in process.env ? 50 : 10;

describe('NodeDatabaseConnection(contents: Uint8Array)', () => {
  test('getContents()', async () => {
    const driver = new NodeDriver();

    try {
      // Setup -----------------------------------------------------------------

      await driver.start();

      const db = await driver.open(SQLITE_FIXTURE);

      // Test ------------------------------------------------------------------

      // Assert that `getContents` resolves.
      const contents = await db.getContents();

      expect(contents).toBeInstanceOf(ByteStream);

      // Assert that the `ByteStream` yields the expected contents.
      // Note: The in-memory database should return the exact original content.
      expect(await byteStreamToBinary(contents)).toEqual(SQLITE_FIXTURE);
    } finally {
      await driver.stop();
    }
  });
});

describe('NodeDatabaseConnection(contents: string)', () => {
  test('getSize()', async () => {
    const driver = new NodeDriver();

    const dir = resolve('.test', crypto.randomUUID());
    const path = resolve(dir, 'db.sqlite');

    const tmpDir = resolve('.tmp');

    await mkdir(dir, { recursive: true });

    await writeFile(path, SQLITE_FIXTURE);

    try {
      // Setup -----------------------------------------------------------------

      await driver.start();

      const db = await driver.open(path);

      // Test ------------------------------------------------------------------

      // Assert that `getContents` resolves.
      const contents = await db.getContents();

      expect(contents).toBeInstanceOf(ByteStream);

      // Assert that the `ByteStream` yields valid SQLite contents.
      // Note: getContents() performs vacuum which compacts the database and may
      // modify internal SQLite metadata.
      const result = await byteStreamToBinary(contents);

      // Should be compacted to 4096 bytes.
      expect(result.length).toEqual(4096);

      // SQLite header should match (first 16 bytes contain format info).
      expect(result.slice(0, 16)).toEqual(COMPCATED_SQLITE_FIXTURE.slice(0, 16));

      await new Promise((resolve) => setTimeout(resolve, ARTIFICIAL_DELAY));

      // Assert that the temporary file was cleaned up.
      expect(await readdir(tmpDir)).toEqual([]);
    } finally {
      await driver.stop();

      await rm(dir, { recursive: true });
    }
  });
});
