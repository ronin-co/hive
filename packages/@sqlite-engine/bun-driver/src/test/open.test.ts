import { BunDatabaseConnection } from '@/lib/connection';
import { BunDriver } from '@/lib/driver';
import { InvalidBinaryContentsError, SQLITE_FIXTURE } from '@sqlite-engine/sdk';
import { describe, expect, test } from 'bun:test';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

describe('BunDriver', () => {
  test('open(Uint8Array)', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();
    await driver.start();

    // Test --------------------------------------------------------------------

    // Assert that `driver.open()` resolves with a `BunDatabaseConnection`.
    expect(driver.open(SQLITE_FIXTURE)).resolves.toBeInstanceOf(BunDatabaseConnection);
  });

  test('open(Uint8Array (empty))', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();
    await driver.start();

    // Test --------------------------------------------------------------------

    // Assert that `driver.open()` rejects with an `InvalidBinaryContentsError`.
    expect(driver.open(new Uint8Array())).rejects.toThrow(InvalidBinaryContentsError);
  });

  test('open(Uint8Array (invalid))', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();
    await driver.start();

    // Test --------------------------------------------------------------------

    // Assert that `driver.open()` rejects with an `InvalidBinaryContentsError`.
    expect(driver.open(new Uint8Array([1, 2, 3, 4]))).rejects.toThrow(
      InvalidBinaryContentsError,
    );
  });

  test('open(string)', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();
    await driver.start();

    const tmpDir = resolve('.test', crypto.randomUUID());
    await mkdir(tmpDir, { recursive: true });

    // Test --------------------------------------------------------------------

    // Create a database in the temporary directory.
    await writeFile(resolve(tmpDir, 'test.db'), SQLITE_FIXTURE);

    try {
      // Assert that `driver.open()` resolves with a `BunDatabaseConnection`.
      expect(driver.open(resolve(tmpDir, 'test.db'))).resolves.toBeInstanceOf(
        BunDatabaseConnection,
      );
    } finally {
      await rm(tmpDir, { recursive: true });
    }
  });

  test('open(string (invalid))', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();
    await driver.start();

    const tmpDir = resolve('.test', crypto.randomUUID());
    await mkdir(tmpDir, { recursive: true });

    // Test --------------------------------------------------------------------

    try {
      // Assert that `driver.open()` rejects with an `Error`.
      expect(driver.open('invalid')).rejects.toThrow();
    } finally {
      await rm(tmpDir, { recursive: true });
    }
  });
});
