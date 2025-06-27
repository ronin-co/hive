import { describe, expect, test } from 'bun:test';
import { WasmDriver } from '@/lib/driver';

describe('WasmDriver', () => {
  test('start()', () => {
    // Setup -------------------------------------------------------------------

    const driver = new WasmDriver();

    // Test --------------------------------------------------------------------

    // Assert that `driver.start()` resolves.
    expect(driver.start()).resolves.toBe(driver);
  });

  test('start() (already started)', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new WasmDriver();

    await driver.start();

    // Test --------------------------------------------------------------------

    // Assert that `driver.start()` resolves.
    expect(driver.start()).resolves.toBe(driver);
  });
});
