import type { Selector } from '@/lib/selector';

export abstract class Auth {
  /**
   * Validate access to a specific Resource for the provided Token.
   *
   * @param resource Resource to validate access to or `null` for root-access.
   * @param token Token to validate access for.
   *
   * @returns Promise resolving if the provided Token is given access.
   *
   * @throws `MissingCredentialsError` if no Credentials are provided.
   * @throws `InvalidCredentialsError` if the provided Token is not valid.
   * @throws `ExpiredCredentialsError` if the provided Token has expired.
   */
  public abstract validate: (
    resource: Selector | null,
    token: string | null,
  ) => Promise<void>;
}
