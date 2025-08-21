import { Auth, type ValidateTokenOptions } from '@hive/sdk/auth';
import { InvalidCredentialsError, MissingCredentialsError } from '@hive/sdk/errors';
import type { Selector } from '@hive/sdk/selector';

/**
 * `Auth` implementation that validates access against a static set of tokens.
 */
export class StaticAuth extends Auth {
  /**
   * Set of tokens that are considered valid.
   */
  public readonly tokens: Set<string>;

  /**
   * Create a new `StaticAuth` instance.
   */
  constructor(tokens: Array<string>) {
    super();

    this.tokens = new Set(tokens);
  }

  public readonly validate = async (
    opts: ValidateTokenOptions,
  ): Promise<{ scope: Selector['key'] | null }> => {
    const { token } = opts;

    // If no token is provided, throw a `MissingCredentialsError`.
    if (!token) throw new MissingCredentialsError();

    // If the token is not in the set, throw an `InvalidCredentialsError`.
    if (!this.tokens.has(token)) throw new InvalidCredentialsError();

    return { scope: null };
  };
}
