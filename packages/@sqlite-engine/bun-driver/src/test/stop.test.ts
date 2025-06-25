import { BunDriver } from '@/lib/driver';
import { describe, expect, test } from 'bun:test';

describe('BunDriver', () => {
  test('stop()', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();

    await driver.start();

    // Test --------------------------------------------------------------------

    // Assert that `driver.stop()` resolves.
    expect(driver.stop()).resolves.toBe(driver);
  });

  test('stop() (already stopped)', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();

    await driver.start();

    await driver.stop();

    // Test --------------------------------------------------------------------

    // Assert that `driver.stop()` resolves.
    expect(driver.stop()).resolves.toBe(driver);
  });
});
