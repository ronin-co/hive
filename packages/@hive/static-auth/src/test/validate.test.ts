import { describe, expect, test } from 'bun:test';
import { InvalidCredentialsError, MissingCredentialsError } from '@hive/sdk/errors';
import { Selector } from '@hive/sdk/selector';
import { StaticAuth } from '@/index';

describe('StaticAuth', () => {
  test('validate({ resource: null, token: null })', async () => {
    // Setup -------------------------------------------------------------------

    const auth = new StaticAuth([crypto.randomUUID()]);

    // Test --------------------------------------------------------------------

    // Assert that `validate` throws a `MissingCredentialsError`.
    expect(
      auth.validate({
        resource: null,
        token: null,
      }),
    ).rejects.toThrow(MissingCredentialsError);
  });

  test('validate({ resource: null, token: Token })', async () => {
    // Setup -------------------------------------------------------------------

    const auth = new StaticAuth([crypto.randomUUID()]);

    // Test --------------------------------------------------------------------

    // Assert that `validate` resolves.
    expect(
      await auth.validate({
        resource: null,
        token: [...auth.tokens][0]!,
      }),
    ).toEqual({ scope: null });
  });

  test('validate({ resource: null, token: Token (invalid) })', async () => {
    // Setup -------------------------------------------------------------------

    const auth = new StaticAuth([crypto.randomUUID()]);

    // Test --------------------------------------------------------------------

    // Assert that `validate` throws a `InvalidCredentialsError`.
    expect(
      auth.validate({
        resource: null,
        token: 'invalid',
      }),
    ).rejects.toThrow(InvalidCredentialsError);
  });

  test('validate({ resource: Selector, token: null })', async () => {
    // Setup -------------------------------------------------------------------

    const auth = new StaticAuth([crypto.randomUUID()]);

    const target = new Selector({ type: 'database', id: crypto.randomUUID() });

    // Test --------------------------------------------------------------------

    // Assert that `validate` throws a `MissingCredentialsError`.
    expect(
      auth.validate({
        resource: target,
        token: null,
      }),
    ).rejects.toThrow(MissingCredentialsError);
  });

  test('validate({ resource: Selector, token: Token })', async () => {
    // Setup -------------------------------------------------------------------

    const auth = new StaticAuth([crypto.randomUUID()]);

    const target = new Selector({ type: 'database', id: crypto.randomUUID() });

    // Test --------------------------------------------------------------------

    // Assert that `validate` resolves.
    expect(
      await auth.validate({
        resource: target,
        token: [...auth.tokens][0]!,
      }),
    ).toEqual({ scope: null });
  });

  test('validate({ resource: Selector, token: Token (invalid) })', async () => {
    // Setup -------------------------------------------------------------------

    const auth = new StaticAuth([crypto.randomUUID()]);

    const target = new Selector({ type: 'database', id: crypto.randomUUID() });

    // Test --------------------------------------------------------------------

    // Assert that `validate` throws a `InvalidCredentialsError`.
    expect(
      auth.validate({
        resource: target,
        token: 'invalid',
      }),
    ).rejects.toThrow(InvalidCredentialsError);
  });
});
