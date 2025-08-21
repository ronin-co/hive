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
  test('validate({ resource: null, token: null })', async () => {
    // Setup -------------------------------------------------------------------

    const keys = new ApiKeyAuth({
      storage: new MemoryStorage({
        driver: new BunDriver(),
      }),
    });

    await keys.start();

    // Test --------------------------------------------------------------------

    // Assert that `validate` throws a `MissingCredentialsError`.
    expect(
      keys.validate({
        resource: null,
        token: null,
      }),
    ).rejects.toThrow(MissingCredentialsError);
  });

  test('validate({ resource: null, token: API Key })', async () => {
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
    expect(
      await keys.validate({
        resource: null,
        token: key,
      }),
    ).toEqual({ scope: null });
  });

  test('validate({ resource: null, token: API Key (invalid) })', async () => {
    // Setup -------------------------------------------------------------------

    const keys = new ApiKeyAuth({
      storage: new MemoryStorage({
        driver: new BunDriver(),
      }),
    });

    await keys.start();

    // Test --------------------------------------------------------------------

    // Assert that `validate` throws a `InvalidCredentialsError`.
    expect(
      keys.validate({
        resource: null,
        token: 'invalid',
      }),
    ).rejects.toThrow(InvalidCredentialsError);
  });

  test('validate({ resource: null, token: API Key (invalid scope) })', async () => {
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
    expect(
      keys.validate({
        resource: null,
        token: key,
      }),
    ).rejects.toThrow(InvalidCredentialsError);
  });

  test('validate({ resource: null, token: API Key (expired) })', async () => {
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
    expect(
      keys.validate({
        resource: null,
        token: key,
      }),
    ).rejects.toThrow(ExpiredCredentialsError);
  });

  test('validate({ resource: Selector, token: null })', async () => {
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
    expect(
      keys.validate({
        resource: target,
        token: null,
      }),
    ).rejects.toThrow(MissingCredentialsError);
  });

  test('validate({ resource: Selector, token: API Key })', async () => {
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
    expect(
      await keys.validate({
        resource: target,
        token: key,
      }),
    ).toEqual({ scope: null });
  });

  test('validate({ resource: Selector, token: API Key (invalid) })', async () => {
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
    expect(
      keys.validate({
        resource: target,
        token: 'invalid',
      }),
    ).rejects.toThrow(InvalidCredentialsError);
  });

  test('validate({ resource: Selector, token: API Key (invalid scope) })', async () => {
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
    expect(
      keys.validate({
        resource: target,
        token: key,
      }),
    ).rejects.toThrow(InvalidCredentialsError);
  });

  test('validate({ resource: Selector, token: API Key (expired) })', async () => {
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
    expect(
      keys.validate({
        resource: target,
        token: key,
      }),
    ).rejects.toThrow(ExpiredCredentialsError);
  });
});
