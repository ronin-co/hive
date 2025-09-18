import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@hive/bun-driver';
import { MemoryStorage } from '@hive/memory-storage';
import {
  ExpiredCredentialsError,
  InvalidCredentialsError,
  MissingCredentialsError,
} from '@hive/sdk/errors';
import { EventEmitter, type EventMap } from '@hive/sdk/events';
import { ApiKeyAuth } from '@/index';

describe('ApiKeyAuth', () => {
  test('isValid(null)', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new MemoryStorage();

    await storage.start({ driver, events });

    const auth = new ApiKeyAuth({
      storage,
    });

    await auth.start();

    // Test --------------------------------------------------------------------

    // Assert that `isValid` rejects with a `MissingCredentialsError`.
    expect(auth.isValid(null)).rejects.toThrow(MissingCredentialsError);
  });

  test('isValid(Token)', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new MemoryStorage();

    await storage.start({ driver, events });

    const auth = new ApiKeyAuth({
      storage,
    });

    await auth.start();

    const { token } = await auth.create({
      name: crypto.randomUUID(),
    });

    // Test --------------------------------------------------------------------

    // Assert that `isValid` resolves.
    expect(await auth.isValid(token)).toEqual({
      id: expect.any(String),
      name: expect.any(String),
      scope: null,
      token: '*'.repeat(32),
      expiresAt: null,
      createdAt: expect.any(Date),
      updatedAt: null,
      deletedAt: null,
    });
  });

  test('isValid(Token (invalid))', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new MemoryStorage();

    await storage.start({ driver, events });

    const auth = new ApiKeyAuth({
      storage,
    });

    await auth.start();

    // Test --------------------------------------------------------------------

    // Assert that `isValid` rejects with an `InvalidCredentialsError`.
    expect(auth.isValid('xxx')).rejects.toThrow(InvalidCredentialsError);
  });

  test('isValid(Token (expired))', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new MemoryStorage();

    await storage.start({ driver, events });

    const auth = new ApiKeyAuth({
      storage,
    });

    await auth.start();

    const { token } = await auth.create({
      name: crypto.randomUUID(),
      expiresAt: new Date(Date.now() - 1000),
    });

    // Test --------------------------------------------------------------------

    // Assert that `isValid` rejects with an `ExpiredCredentialsError`.
    expect(auth.isValid(token)).rejects.toThrow(ExpiredCredentialsError);
  });
});
