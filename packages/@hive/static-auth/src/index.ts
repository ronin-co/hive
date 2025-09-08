import {
  Auth,
  type CreateCredentialOptions,
  type Credential,
  type UpdateCredentialOptions,
} from '@hive/sdk/auth';
import {
  ExpiredCredentialsError,
  InvalidCredentialsError,
  MissingCredentialsError,
} from '@hive/sdk/errors';
import type { Selector } from '@hive/sdk/selector';

/**
 * `Auth` implementation that validates access against a static set of tokens.
 */

export class StaticAuth extends Auth {
  /**
   * Set of tokens that are considered valid.
   */
  public readonly tokens: Map<Credential['token'], Credential>;

  /**
   * Create a new `StaticAuth` instance.
   */
  constructor(tokens: Array<string | (CreateCredentialOptions & { token: string })>) {
    super();

    this.tokens = new Map();

    for (const token of tokens) {
      if (typeof token === 'string') {
        this.tokens.set(token, {
          id: crypto.randomUUID(),
          name: crypto.randomUUID(),
          scope: null,
          token,
          expiresAt: null,
          createdAt: new Date(),
          updatedAt: null,
          deletedAt: null,
        });
      } else {
        this.tokens.set(token.token, {
          id: crypto.randomUUID(),
          name: token.name,
          scope: token.scope?.key ?? null,
          token: token.token,
          expiresAt: token.expiresAt ?? null,
          createdAt: new Date(),
          updatedAt: null,
          deletedAt: null,
        });
      }
    }
  }

  public readonly list = async (): Promise<Array<Credential>> => {
    return Array.from(this.tokens.values()).map((credential) => ({
      ...credential,
      token: '*'.repeat(32),
    }));
  };

  public readonly create = async (
    _opts: CreateCredentialOptions,
  ): Promise<Credential> => {
    throw new Error('Not implemented.');
  };

  public readonly update = async (
    _id: string,
    _opts: UpdateCredentialOptions,
  ): Promise<Credential> => {
    throw new Error('Not implemented.');
  };

  public readonly delete = async (_id: string): Promise<void> => {
    throw new Error('Not implemented.');
  };

  public readonly isValid = async (
    token: string | null | undefined,
  ): Promise<Credential> => {
    // If no token is provided, throw a `MissingCredentialsError`.
    if (!token) throw new MissingCredentialsError();

    const credential = this.tokens.get(token);

    // If the Credential was not found, throw an `InvalidCredentialsError`.
    if (!credential) throw new InvalidCredentialsError();

    // If the Credential has expired, throw an `ExpiredCredentialsError`.
    if (credential.expiresAt && credential.expiresAt < new Date())
      throw new ExpiredCredentialsError();

    return {
      ...credential,
      token: '*'.repeat(32),
    };
  };

  public readonly hasAccess = async (
    token: string | null | undefined,
    resource: Selector | null | undefined,
  ): Promise<Credential> => {
    // If no token is provided, throw a `MissingCredentialsError`.
    if (!token) throw new MissingCredentialsError();

    const credential = this.tokens.get(token);

    // If the Credential was not found, throw an `InvalidCredentialsError`.
    if (!credential) throw new InvalidCredentialsError();

    // If the Credential has expired, throw an `ExpiredCredentialsError`.
    if (credential.expiresAt && credential.expiresAt < new Date())
      throw new ExpiredCredentialsError();

    // If no Resource is provided to validate access to, allow access.
    if (resource === undefined)
      return {
        ...credential,
        token: '*'.repeat(32),
      };

    // If the resolved Credential is not limited to a specific scope, allow access.
    if (!credential.scope)
      return {
        ...credential,
        token: '*'.repeat(32),
      };

    // If root-access is requested but the Credential is scoped, deny access.
    if (resource === null) throw new InvalidCredentialsError();

    // If access to a specific Resource is requested, check if the Resource
    // lies within the scope of the Credential.
    if (!resource.key.startsWith(credential.scope)) throw new InvalidCredentialsError();

    return {
      ...credential,
      token: '*'.repeat(32),
    };
  };
}
