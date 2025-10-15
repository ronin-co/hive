import { describe, expect, test } from 'bun:test';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { SQLITE_FIXTURE } from '@hive/sdk/sqlite';
import { NodeDriver } from '@/index';

describe('BunDatabaseConnection(contents: Uint8Array)', () => {
  test('getSize()', async () => {
    const driver = new NodeDriver();

    try {
      // Setup -----------------------------------------------------------------

      await driver.start();

      const db = await driver.open(SQLITE_FIXTURE);

      // Test ------------------------------------------------------------------

      // Assert that `getSize` resolves.
      expect(await db.getSize()).toBe(SQLITE_FIXTURE.length);
    } finally {
      await driver.stop();
    }
  });
});

describe('BunDatabaseConnection(contents: string)', () => {
  test('getSize()', async () => {
    const driver = new NodeDriver();

    const dir = resolve('.test', crypto.randomUUID());
    const path = resolve(dir, 'db.sqlite');

    await mkdir(dir, { recursive: true });

    await writeFile(path, SQLITE_FIXTURE);

    try {
      // Setup -----------------------------------------------------------------

      await driver.start();

      const db = await driver.open(path);

      // Test ------------------------------------------------------------------

      // Assert that `getSize` resolves.
      expect(await db.getSize()).toBe(SQLITE_FIXTURE.length);
    } finally {
      await driver.stop();

      await rm(dir, { recursive: true });
    }
  });
});
