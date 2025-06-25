import { BunDriver } from '@/lib/driver';
import { describe, expect, test } from 'bun:test';

describe('BunDriver', () => {
  test('start()', () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();

    // Test --------------------------------------------------------------------

    // Assert that `driver.start()` resolves.
    expect(driver.start()).resolves.toBe(driver);
  });

  test('start() (already started)', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();

    await driver.start();

    // Test --------------------------------------------------------------------

    // Assert that `driver.start()` resolves.
    expect(driver.start()).resolves.toBe(driver);
  });
});
