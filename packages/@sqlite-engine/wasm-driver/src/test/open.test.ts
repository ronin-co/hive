import { WasmDatabaseConnection } from '@/lib/connection';
import { WasmDriver } from '@/lib/driver';
import { InvalidBinaryContentsError, SQLITE_FIXTURE } from '@sqlite-engine/sdk';
import { describe, expect, test } from 'bun:test';

describe('WasmDriver', () => {
  test('open(Uint8Array)', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new WasmDriver();
    await driver.start();

    // Test --------------------------------------------------------------------

    // Assert that `driver.open()` resolves with a `BunDatabaseConnection`.
    expect(driver.open(SQLITE_FIXTURE)).resolves.toBeInstanceOf(WasmDatabaseConnection);
  });

  test('open(Uint8Array (empty))', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new WasmDriver();
    await driver.start();

    // Test --------------------------------------------------------------------

    // Assert that `driver.open()` rejects with an `InvalidBinaryContentsError`.
    expect(driver.open(new Uint8Array())).rejects.toThrow(InvalidBinaryContentsError);
  });

  test('open(Uint8Array (invalid))', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new WasmDriver();
    await driver.start();

    // Test --------------------------------------------------------------------

    // Assert that `driver.open()` rejects with an `InvalidBinaryContentsError`.
    expect(driver.open(new Uint8Array([1, 2, 3, 4]))).rejects.toThrow(
      InvalidBinaryContentsError,
    );
  });

  test('open(string)', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new WasmDriver();
    await driver.start();

    // Test --------------------------------------------------------------------

    // Assert that `driver.open()` rejects with an `Error`.
    expect(driver.open('invalid')).rejects.toThrow();
  });

  test('open(string (invalid))', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new WasmDriver();
    await driver.start();

    // Test --------------------------------------------------------------------

    // Assert that `driver.open()` rejects with an `Error`.
    expect(driver.open('invalid')).rejects.toThrow();
  });
});
