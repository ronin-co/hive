import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@hive/bun-driver';
import { MemoryStorage } from '@hive/memory-storage';
import { ExpiredCredentialsError, InvalidCredentialsError } from '@hive/sdk/errors';
import { ApiKeyAuth } from '@/index';

describe('ApiKeyAuth', () => {
  test('invalidate(API Key)', async () => {
    // Setup -------------------------------------------------------------------

    const keys = new ApiKeyAuth({
      storage: new MemoryStorage({
        driver: new BunDriver(),
      }),
    });

    const key = await keys.create();

    // Test --------------------------------------------------------------------

    // Assert that `invalidate` resolves.
    expect(await keys.invalidate(key)).toBeUndefined();

    // Assert that the API Key is no longer valid.
    expect(
      keys.validate({
        token: key,
        resource: null,
      }),
    ).rejects.toThrow(ExpiredCredentialsError);
  });

  test('invalidate(API Key (invalid))', async () => {
    // Setup -------------------------------------------------------------------

    const keys = new ApiKeyAuth({
      storage: new MemoryStorage({
        driver: new BunDriver(),
      }),
    });

    const key = 'invalid';

    // Test --------------------------------------------------------------------

    // Assert that `invalidate` rejects with an `InvalidCredentialsError`.
    expect(keys.invalidate(key)).rejects.toThrow(InvalidCredentialsError);
  });
});
