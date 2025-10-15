import { mkdir, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { SQLITE_FIXTURE } from '@hive/sdk/sqlite';
import { describe, expect, test } from 'vitest';
import { NodeDatabaseConnection, NodeDriver } from '@/index';

describe('NodeDriver', () => {
  test('open(contents: Uint8Array)', async () => {
    const driver = new NodeDriver();

    try {
      // Setup -----------------------------------------------------------------

      await driver.start();

      // Test ------------------------------------------------------------------

      // Assert that `open` resolves.
      const db = await driver.open(SQLITE_FIXTURE);

      // Assert that `open` returns a `NodeDatabaseConnection` instance.
      expect(db).toBeInstanceOf(NodeDatabaseConnection);
    } finally {
      await driver.stop();
    }
  });

  test('open(contents: Uint8Array (empty))', async () => {
    const driver = new NodeDriver();

    try {
      // Setup -----------------------------------------------------------------

      await driver.start();

      // Test ------------------------------------------------------------------

      // Assert that `open` rejects.
      await expect(driver.open(new Uint8Array())).rejects.toThrow(Error);
    } finally {
      await driver.stop();
    }
  });

  test('open(contents: Uint8Array (invalid))', async () => {
    const driver = new NodeDriver();

    try {
      // Setup -----------------------------------------------------------------

      await driver.start();

      // Test ------------------------------------------------------------------

      // Assert that `open` rejects.
      await expect(driver.open(new Uint8Array([0x00, 0x00, 0x00, 0x00]))).rejects.toThrow(
        Error,
      );
    } finally {
      await driver.stop();
    }
  });

  test('open(contents: string)', async () => {
    const driver = new NodeDriver();

    const dir = resolve('.test', crypto.randomUUID());
    const path = resolve(dir, 'db.sqlite');

    await mkdir(dir, { recursive: true });

    await writeFile(path, SQLITE_FIXTURE);

    try {
      // Setup -----------------------------------------------------------------

      await driver.start();

      // Test ------------------------------------------------------------------

      // Assert that `open` resolves.
      const db = await driver.open(path);

      // Assert that `open` returns a `NodeDatabaseConnection` instance.
      expect(db).toBeInstanceOf(NodeDatabaseConnection);
    } finally {
      await driver.stop();

      await rm(dir, { recursive: true });
    }
  });

  test('open(contents: string (missing))', async () => {
    const driver = new NodeDriver();

    const dir = resolve('.test', crypto.randomUUID());
    const path = resolve(dir, 'db.sqlite');

    await mkdir(dir, { recursive: true });

    try {
      // Setup -----------------------------------------------------------------

      await driver.start();

      // Test ------------------------------------------------------------------

      // Assert that `open` rejects.
      await expect(driver.open(path)).rejects.toThrow(Error);
    } finally {
      await driver.stop();

      await rm(dir, { recursive: true });
    }
  });

  test('open(contents: string (empty))', async () => {
    const driver = new NodeDriver();

    const dir = resolve('.test', crypto.randomUUID());
    const path = resolve(dir, 'db.sqlite');

    await mkdir(dir, { recursive: true });

    await writeFile(path, new Uint8Array());

    try {
      // Setup -----------------------------------------------------------------

      await driver.start();

      // Test ------------------------------------------------------------------

      // Assert that `open` resolves.
      expect(await driver.open(path)).toBeInstanceOf(NodeDatabaseConnection);
    } finally {
      await driver.stop();

      await rm(dir, { recursive: true });
    }
  });

  test('open(contents: string (invalid))', async () => {
    const driver = new NodeDriver();

    const dir = resolve('.test', crypto.randomUUID());
    const path = resolve(dir, 'db.sqlite');

    await mkdir(dir, { recursive: true });

    await writeFile(path, new Uint8Array([0x00, 0x00, 0x00, 0x00]));

    try {
      // Setup -----------------------------------------------------------------

      await driver.start();

      // Test ------------------------------------------------------------------

      // Assert that `open` rejects.
      await expect(driver.open(path)).rejects.toThrow(Error);
    } finally {
      await driver.stop();

      await rm(dir, { recursive: true });
    }
  });
});
