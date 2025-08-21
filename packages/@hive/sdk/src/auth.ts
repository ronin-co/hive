import type { Selector } from '@/selector';

export interface ValidateTokenOptions {
  /**
   * Token to validate access for.
   */
  token: string | null;

  /**
   * Resource to validate access to. Possible values include:
   *
   * - `Selector`: Validate access to a specific Resource.
   * - `null`: Validate root-access.
   * - `undefined`: Validate access to any Resource.
   */
  resource: Selector | null | undefined;
}

export abstract class Auth {
  /**
   * Validate access to a specific Resource for the provided Token.
   *
   * @param opts Object containing the `token` and `resource` to validate
   * access for.
   *
   * @returns Promise resolving details about the provided Token.
   *
   * @throws `MissingCredentialsError` if no Credentials are provided.
   * @throws `InvalidCredentialsError` if the provided Token is not valid.
   * @throws `ExpiredCredentialsError` if the provided Token has expired.
   */
  public abstract validate: (
    opts: ValidateTokenOptions,
  ) => Promise<{ scope: Selector['key'] | null }>;
}
