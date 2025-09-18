import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@hive/bun-driver';
import { MemoryStorage } from '@hive/memory-storage';
import {
  ExpiredCredentialsError,
  InvalidCredentialsError,
  MissingCredentialsError,
} from '@hive/sdk/errors';
import { EventEmitter, type EventMap } from '@hive/sdk/events';
import { Selector } from '@hive/sdk/selector';
import { ApiKeyAuth } from '@/index';

describe('ApiKeyAuth', () => {
  test('hasAccess(null, undefined)', async () => {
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

    // Assert that `hasAccess` rejects with a `MissingCredentialsError`.
    expect(auth.hasAccess(null, undefined)).rejects.toThrow(MissingCredentialsError);
  });

  test('hasAccess(Token, undefined)', async () => {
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

    // Assert that `hasAccess` resolves.
    expect(await auth.hasAccess(token, undefined)).toEqual({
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

  test('hasAccess(Token (invalid), undefined)', async () => {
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

    // Assert that `hasAccess` rejects with a `InvalidCredentialsError`.
    expect(auth.hasAccess('xxx', undefined)).rejects.toThrow(InvalidCredentialsError);
  });

  test('hasAccess(Token (expired), undefined)', async () => {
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

    // Assert that `hasAccess` rejects with an `ExpiredCredentialsError`.
    expect(auth.hasAccess(token, undefined)).rejects.toThrow(ExpiredCredentialsError);
  });

  test('hasAccess(null, null)', async () => {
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

    // Assert that `hasAccess` rejects with a `MissingCredentialsError`.
    expect(auth.hasAccess(null, null)).rejects.toThrow(MissingCredentialsError);
  });

  test('hasAccess(Token, null)', async () => {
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

    // Assert that `hasAccess` resolves.
    expect(await auth.hasAccess(token, null)).toEqual({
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

  test('hasAccess(Token (invalid), null)', async () => {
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

    // Assert that `hasAccess` rejects with a `InvalidCredentialsError`.
    expect(auth.hasAccess('xxx', null)).rejects.toThrow(InvalidCredentialsError);
  });

  test('hasAccess(Token (expired), null)', async () => {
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

    // Assert that `hasAccess` rejects with an `ExpiredCredentialsError`.
    expect(auth.hasAccess(token, null)).rejects.toThrow(ExpiredCredentialsError);
  });

  test('hasAccess(Token (incorrect scope), null)', async () => {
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
      scope: new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      }),
    });

    // Test --------------------------------------------------------------------

    // Assert that `hasAccess` rejects with a `InvalidCredentialsError`.
    expect(auth.hasAccess(token, null)).rejects.toThrow(InvalidCredentialsError);
  });

  test('hasAccess(null, Selector)', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new MemoryStorage();

    await storage.start({ driver, events });

    const auth = new ApiKeyAuth({
      storage,
    });

    await auth.start();

    const target = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    // Test --------------------------------------------------------------------

    // Assert that `hasAccess` rejects with a `MissingCredentialsError`.
    expect(auth.hasAccess(null, target)).rejects.toThrow(MissingCredentialsError);
  });

  test('hasAccess(Token, Selector)', async () => {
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

    const target = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    // Test --------------------------------------------------------------------

    // Assert that `hasAccess` resolves.
    expect(await auth.hasAccess(token, target)).toEqual({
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

  test('hasAccess(Token (invalid), Selector)', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new MemoryStorage();

    await storage.start({ driver, events });

    const auth = new ApiKeyAuth({
      storage,
    });

    await auth.start();

    const target = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    // Test --------------------------------------------------------------------

    // Assert that `hasAccess` rejects with a `InvalidCredentialsError`.
    expect(auth.hasAccess('xxx', target)).rejects.toThrow(InvalidCredentialsError);
  });

  test('hasAccess(Token (expired), Selector)', async () => {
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

    const target = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    // Test --------------------------------------------------------------------

    // Assert that `hasAccess` rejects with a `InvalidCredentialsError`.
    expect(auth.hasAccess(token, target)).rejects.toThrow(ExpiredCredentialsError);
  });

  test('hasAccess(Token (incorrect scope), Selector)', async () => {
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
      scope: new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      }),
    });

    const target = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    // Test --------------------------------------------------------------------

    // Assert that `hasAccess` rejects with a `InvalidCredentialsError`.
    expect(auth.hasAccess(token, target)).rejects.toThrow(InvalidCredentialsError);
  });
});
