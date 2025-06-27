import { describe, expect, test } from 'bun:test';
import { WasmDriver } from '@/lib/driver';

describe('WasmDriver', () => {
  test('stop()', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new WasmDriver();

    await driver.start();

    // Test --------------------------------------------------------------------

    // Assert that `driver.stop()` resolves.
    expect(driver.stop()).resolves.toBe(driver);
  });

  test('stop() (already stopped)', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new WasmDriver();

    await driver.start();

    await driver.stop();

    // Test --------------------------------------------------------------------

    // Assert that `driver.stop()` resolves.
    expect(driver.stop()).resolves.toBe(driver);
  });
});
