import type { Selector } from '@/selector';

export abstract class Auth {
  /**
   * Validate access to a specific Resource for the provided Token.
   *
   * @param resource Resource to validate access to or `null` for root-access.
   * @param token Token to validate access for.
   *
   * @returns Promise resolving details about the provided Token.
   *
   * @throws `MissingCredentialsError` if no Credentials are provided.
   * @throws `InvalidCredentialsError` if the provided Token is not valid.
   * @throws `ExpiredCredentialsError` if the provided Token has expired.
   */
  public abstract validate: (
    resource: Selector | null,
    token: string | null,
  ) => Promise<{ scope: Selector['key'] | null }>;

  /**
   * Check if a provided Token is valid, without checking its access.
   *
   * @param token Token to check if exists for.
   *
   * @returns Promise resolving details about the provided Token.
   *
   * @throws `InvalidCredentialsError` if the provided Token is not valid.
   * @throws `ExpiredCredentialsError` if the provided Token has expired.
   */
  public abstract exists: (token: string) => Promise<{ scope: Selector['key'] | null }>;
}
