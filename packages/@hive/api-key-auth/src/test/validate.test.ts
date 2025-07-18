import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@hive/bun-driver';
import { MemoryStorage } from '@hive/memory-storage';
import {
  ExpiredCredentialsError,
  InvalidCredentialsError,
  MissingCredentialsError,
} from '@hive/sdk/errors';
import { Selector } from '@hive/sdk/selector';
import { ApiKeyAuth } from '@/index';

describe('ApiKeyAuth', () => {
  test('validate(null, null)', async () => {
    // Setup -------------------------------------------------------------------

    const keys = new ApiKeyAuth({
      storage: new MemoryStorage({
        driver: new BunDriver(),
      }),
    });

    await keys.start();

    // Test --------------------------------------------------------------------

    // Assert that `validate` throws a `MissingCredentialsError`.
    expect(keys.validate(null, null)).rejects.toThrow(MissingCredentialsError);
  });

  test('validate(null, API Key)', async () => {
    // Setup -------------------------------------------------------------------

    const keys = new ApiKeyAuth({
      storage: new MemoryStorage({
        driver: new BunDriver(),
      }),
    });

    await keys.start();

    const key = await keys.create();

    // Test --------------------------------------------------------------------

    // Assert that `validate` resolves.
    expect(await keys.validate(null, key)).toBeUndefined();
  });

  test('validate(null, API Key (invalid))', async () => {
    // Setup -------------------------------------------------------------------

    const keys = new ApiKeyAuth({
      storage: new MemoryStorage({
        driver: new BunDriver(),
      }),
    });

    await keys.start();

    // Test --------------------------------------------------------------------

    // Assert that `validate` throws a `InvalidCredentialsError`.
    expect(keys.validate(null, 'invalid')).rejects.toThrow(InvalidCredentialsError);
  });

  test('validate(null, API Key (invalid scope))', async () => {
    // Setup -------------------------------------------------------------------

    const keys = new ApiKeyAuth({
      storage: new MemoryStorage({
        driver: new BunDriver(),
      }),
    });

    await keys.start();

    const scope = new Selector({ type: 'database', id: crypto.randomUUID() });

    const key = await keys.create({ scope });

    // Test --------------------------------------------------------------------

    // Assert that `validate` throws a `InvalidCredentialsError`.
    expect(keys.validate(null, key)).rejects.toThrow(InvalidCredentialsError);
  });

  test('validate(null, API Key (expired))', async () => {
    // Setup -------------------------------------------------------------------

    const keys = new ApiKeyAuth({
      storage: new MemoryStorage({
        driver: new BunDriver(),
      }),
    });

    await keys.start();

    const key = await keys.create({ expires: new Date(Date.now() - 1000) });

    // Test --------------------------------------------------------------------

    // Assert that `validate` throws a `ExpiredCredentialsError`.
    expect(keys.validate(null, key)).rejects.toThrow(ExpiredCredentialsError);
  });

  test('validate(Selector, null)', async () => {
    // Setup -------------------------------------------------------------------

    const keys = new ApiKeyAuth({
      storage: new MemoryStorage({
        driver: new BunDriver(),
      }),
    });

    await keys.start();

    const target = new Selector({ type: 'database', id: crypto.randomUUID() });

    // Test --------------------------------------------------------------------

    // Assert that `validate` throws a `MissingCredentialsError`.
    expect(keys.validate(target, null)).rejects.toThrow(MissingCredentialsError);
  });

  test('validate(Selector, API Key)', async () => {
    // Setup -------------------------------------------------------------------

    const keys = new ApiKeyAuth({
      storage: new MemoryStorage({
        driver: new BunDriver(),
      }),
    });

    await keys.start();

    const target = new Selector({ type: 'database', id: crypto.randomUUID() });

    const key = await keys.create();

    // Test --------------------------------------------------------------------

    // Assert that `validate` resolves.
    expect(await keys.validate(target, key)).toBeUndefined();
  });

  test('validate(Selector, API Key (invalid))', async () => {
    // Setup -------------------------------------------------------------------

    const keys = new ApiKeyAuth({
      storage: new MemoryStorage({
        driver: new BunDriver(),
      }),
    });

    await keys.start();

    const target = new Selector({ type: 'database', id: crypto.randomUUID() });

    // Test --------------------------------------------------------------------

    // Assert that `validate` throws a `InvalidCredentialsError`.
    expect(keys.validate(target, 'invalid')).rejects.toThrow(InvalidCredentialsError);
  });

  test('validate(Selector, API Key (invalid scope))', async () => {
    // Setup -------------------------------------------------------------------

    const keys = new ApiKeyAuth({
      storage: new MemoryStorage({
        driver: new BunDriver(),
      }),
    });

    await keys.start();

    const target = new Selector({ type: 'database', id: crypto.randomUUID() });

    const scope = new Selector({ type: 'database', id: crypto.randomUUID() });

    const key = await keys.create({ scope });

    // Test --------------------------------------------------------------------

    // Assert that `validate` throws a `InvalidCredentialsError`.
    expect(keys.validate(target, key)).rejects.toThrow(InvalidCredentialsError);
  });

  test('validate(Selector, API Key (expired))', async () => {
    // Setup -------------------------------------------------------------------

    const keys = new ApiKeyAuth({
      storage: new MemoryStorage({
        driver: new BunDriver(),
      }),
    });

    await keys.start();

    const target = new Selector({ type: 'database', id: crypto.randomUUID() });

    const key = await keys.create({ expires: new Date(Date.now() - 1000) });

    // Test --------------------------------------------------------------------

    // Assert that `validate` throws a `ExpiredCredentialsError`.
    expect(keys.validate(target, key)).rejects.toThrow(ExpiredCredentialsError);
  });
});
