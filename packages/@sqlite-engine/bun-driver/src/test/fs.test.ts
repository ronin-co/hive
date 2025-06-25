import { BunDriver } from '@/lib/driver';
import { describe, expect, test } from 'bun:test';

describe('BunDriver', () => {
  test('fs', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();
    await driver.start();

    // Test --------------------------------------------------------------------

    // Assert that `driver.fs` is `true`.
    expect(driver.fs).toBe(true);
  });
});
