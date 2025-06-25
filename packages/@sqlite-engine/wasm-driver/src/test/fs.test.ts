import { WasmDriver } from '@/lib/driver';
import { describe, expect, test } from 'bun:test';

describe('WasmDriver', () => {
  test('fs', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new WasmDriver();
    await driver.start();

    // Test --------------------------------------------------------------------

    // Assert that `driver.fs` is `false`.
    expect(driver.fs).toBe(false);
  });
});
