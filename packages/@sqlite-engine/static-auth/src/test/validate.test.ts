import { describe, expect, test } from 'bun:test';
import {
  InvalidCredentialsError,
  MissingCredentialsError,
  Selector,
} from '@sqlite-engine/sdk';
import { StaticAuth } from '@/index';

describe('StaticAuth', () => {
  test('validate(null, null)', async () => {
    // Setup -------------------------------------------------------------------

    const auth = new StaticAuth([crypto.randomUUID()]);

    // Test --------------------------------------------------------------------

    // Assert that `validate` throws a `MissingCredentialsError`.
    expect(auth.validate(null, null)).rejects.toThrow(MissingCredentialsError);
  });

  test('validate(null, Token)', async () => {
    // Setup -------------------------------------------------------------------

    const auth = new StaticAuth([crypto.randomUUID()]);

    // Test --------------------------------------------------------------------

    // Assert that `validate` resolves.
    expect(await auth.validate(null, [...auth.tokens][0]!)).toBeUndefined();
  });

  test('validate(null, Token (invalid))', async () => {
    // Setup -------------------------------------------------------------------

    const auth = new StaticAuth([crypto.randomUUID()]);

    // Test --------------------------------------------------------------------

    // Assert that `validate` throws a `InvalidCredentialsError`.
    expect(auth.validate(null, 'invalid')).rejects.toThrow(InvalidCredentialsError);
  });

  test('validate(Selector, null)', async () => {
    // Setup -------------------------------------------------------------------

    const auth = new StaticAuth([crypto.randomUUID()]);

    const target = new Selector({ type: 'database', id: crypto.randomUUID() });

    // Test --------------------------------------------------------------------

    // Assert that `validate` throws a `MissingCredentialsError`.
    expect(auth.validate(target, null)).rejects.toThrow(MissingCredentialsError);
  });

  test('validate(Selector, Token)', async () => {
    // Setup -------------------------------------------------------------------

    const auth = new StaticAuth([crypto.randomUUID()]);

    const target = new Selector({ type: 'database', id: crypto.randomUUID() });

    // Test --------------------------------------------------------------------

    // Assert that `validate` resolves.
    expect(await auth.validate(target, [...auth.tokens][0]!)).toBeUndefined();
  });

  test('validate(Selector, Token (invalid))', async () => {
    // Setup -------------------------------------------------------------------

    const auth = new StaticAuth([crypto.randomUUID()]);

    const target = new Selector({ type: 'database', id: crypto.randomUUID() });

    // Test --------------------------------------------------------------------

    // Assert that `validate` throws a `InvalidCredentialsError`.
    expect(auth.validate(target, 'invalid')).rejects.toThrow(InvalidCredentialsError);
  });
});
