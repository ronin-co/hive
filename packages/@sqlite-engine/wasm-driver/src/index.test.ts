import { WasmDriver } from '@/lib/driver';
import { describe, expect, test } from 'bun:test';

describe('WasmDriver', () => {
  test('should be defined', () => {
    expect(WasmDriver).toBeDefined();
  });
});
