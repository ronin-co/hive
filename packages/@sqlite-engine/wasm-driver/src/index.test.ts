import { WasmDriver } from '@/lib/driver';
import { describe, expect, test } from 'bun:test';

describe('WasmDriver', () => {
  test('should be defined', async () => {
    expect(WasmDriver).toBeDefined();

    const driver = new WasmDriver();

    await driver.start();
  });
});
