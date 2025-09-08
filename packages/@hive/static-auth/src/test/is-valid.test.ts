import { describe, expect, test } from 'bun:test';
import {
  ExpiredCredentialsError,
  InvalidCredentialsError,
  MissingCredentialsError,
} from '@hive/sdk/errors';
import { StaticAuth } from '@/index';

describe('StaticAuth', () => {
  test('isValid(null)', async () => {
    // Setup -------------------------------------------------------------------

    const token = crypto.randomUUID();

    const auth = new StaticAuth([token]);

    // Test --------------------------------------------------------------------

    // Assert that `isValid` throws a `MissingCredentialsError`.
    expect(auth.isValid(null)).rejects.toThrow(MissingCredentialsError);
  });

  test('isValid(Token)', async () => {
    // Setup -------------------------------------------------------------------

    const token = crypto.randomUUID();

    const auth = new StaticAuth([token]);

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

    const token = crypto.randomUUID();

    const auth = new StaticAuth([token]);

    // Test --------------------------------------------------------------------

    // Assert that `isValid` throws a `InvalidCredentialsError`.
    expect(auth.isValid('xxx')).rejects.toThrow(InvalidCredentialsError);
  });

  test('isValid(Token (expired))', async () => {
    // Setup -------------------------------------------------------------------

    const token = crypto.randomUUID();

    const auth = new StaticAuth([token]);

    // Test --------------------------------------------------------------------

    // Manually mark the Token as expired.
    auth.tokens.get(token)!.expiresAt = new Date(Date.now() - 1000);

    // Assert that `isValid` throws a `InvalidCredentialsError`.
    expect(auth.isValid(token)).rejects.toThrow(ExpiredCredentialsError);
  });
});
