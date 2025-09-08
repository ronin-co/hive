import { describe, expect, test } from 'bun:test';
import {
  ExpiredCredentialsError,
  InvalidCredentialsError,
  MissingCredentialsError,
} from '@hive/sdk/errors';
import { Selector } from '@hive/sdk/selector';
import { StaticAuth } from '@/index';

describe('StaticAuth', () => {
  test('hasAccess(null, undefined)', async () => {
    // Setup -------------------------------------------------------------------

    const token = crypto.randomUUID();

    const auth = new StaticAuth([token]);

    // Test --------------------------------------------------------------------

    // Assert that `hasAccess` rejects with a `MissingCredentialsError`.
    expect(auth.hasAccess(null, undefined)).rejects.toThrow(MissingCredentialsError);
  });

  test('hasAccess(Token, undefined)', async () => {
    // Setup -------------------------------------------------------------------

    const token = crypto.randomUUID();

    const auth = new StaticAuth([token]);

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

    const token = crypto.randomUUID();

    const auth = new StaticAuth([token]);

    // Test --------------------------------------------------------------------

    // Assert that `hasAccess` rejects with a `InvalidCredentialsError`.
    expect(auth.hasAccess('xxx', undefined)).rejects.toThrow(InvalidCredentialsError);
  });

  test('hasAccess(Token (expired), undefined)', async () => {
    // Setup -------------------------------------------------------------------

    const token = crypto.randomUUID();

    const auth = new StaticAuth([token]);

    // Test --------------------------------------------------------------------

    // Manually mark the Token as expired.
    auth.tokens.get(token)!.expiresAt = new Date(Date.now() - 1000);

    // Assert that `hasAccess` rejects with an `ExpiredCredentialsError`.
    expect(auth.hasAccess(token, undefined)).rejects.toThrow(ExpiredCredentialsError);
  });

  test('hasAccess(null, null)', async () => {
    // Setup -------------------------------------------------------------------

    const token = crypto.randomUUID();

    const auth = new StaticAuth([token]);

    // Test --------------------------------------------------------------------

    // Assert that `hasAccess` rejects with a `MissingCredentialsError`.
    expect(auth.hasAccess(null, null)).rejects.toThrow(MissingCredentialsError);
  });

  test('hasAccess(Token, null)', async () => {
    // Setup -------------------------------------------------------------------

    const token = crypto.randomUUID();

    const auth = new StaticAuth([token]);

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

    const token = crypto.randomUUID();

    const auth = new StaticAuth([token]);

    // Test --------------------------------------------------------------------

    // Assert that `hasAccess` rejects with a `InvalidCredentialsError`.
    expect(auth.hasAccess('xxx', null)).rejects.toThrow(InvalidCredentialsError);
  });

  test('hasAccess(Token (expired), null)', async () => {
    // Setup -------------------------------------------------------------------

    const token = crypto.randomUUID();

    const auth = new StaticAuth([token]);

    // Test --------------------------------------------------------------------

    // Manually mark the Token as expired.
    auth.tokens.get(token)!.expiresAt = new Date(Date.now() - 1000);

    // Assert that `hasAccess` rejects with an `ExpiredCredentialsError`.
    expect(auth.hasAccess(token, null)).rejects.toThrow(ExpiredCredentialsError);
  });

  test('hasAccess(Token (incorrect scope), null)', async () => {
    // Setup -------------------------------------------------------------------

    const token = crypto.randomUUID();

    const auth = new StaticAuth([token]);

    // Test --------------------------------------------------------------------

    // Manually mark the Token as having an incorrect scope.
    auth.tokens.get(token)!.scope = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    }).key;

    // Assert that `hasAccess` rejects with a `InvalidCredentialsError`.
    expect(auth.hasAccess(token, null)).rejects.toThrow(InvalidCredentialsError);
  });

  test('hasAccess(null, Selector)', async () => {
    // Setup -------------------------------------------------------------------

    const token = crypto.randomUUID();

    const auth = new StaticAuth([token]);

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

    const token = crypto.randomUUID();

    const auth = new StaticAuth([token]);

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

    const token = crypto.randomUUID();

    const auth = new StaticAuth([token]);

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

    const token = crypto.randomUUID();

    const auth = new StaticAuth([token]);

    const target = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    // Test --------------------------------------------------------------------

    // Manually mark the Token as expired.
    auth.tokens.get(token)!.expiresAt = new Date(Date.now() - 1000);

    // Assert that `hasAccess` rejects with an `ExpiredCredentialsError`.
    expect(auth.hasAccess(token, target)).rejects.toThrow(ExpiredCredentialsError);
  });

  test('hasAccess(Token (incorrect scope), Selector)', async () => {
    // Setup -------------------------------------------------------------------

    const token = crypto.randomUUID();

    const auth = new StaticAuth([token]);

    const target = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    // Test --------------------------------------------------------------------

    // Manually mark the Token as having an incorrect scope.
    auth.tokens.get(token)!.scope = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    }).key;

    // Assert that `hasAccess` rejects with a `InvalidCredentialsError`.
    expect(auth.hasAccess(token, target)).rejects.toThrow(InvalidCredentialsError);
  });
});
