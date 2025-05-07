import type { Validator } from '@/lib/auth/lib/validator';
import type { ResourceDescriptor } from '@/lib/descriptor';
import { InvalidCredentialsError, MissingCredentialsError } from '@/lib/errors';

export * from '@/lib/auth/lib/credentials';
export * from '@/lib/auth/lib/validator';

/**
 * Validate the provided Credentials against the provided Validators.
 *
 * @param credentials Serialized Credentials to validate.
 * @param resource Descriptor of the Resource that access is being validated
 * for or `null` if root access is required.
 * @param validators List of `Validator` instances to use for validating the
 * provided Credentials.
 *
 * @returns Promise resolving to `true` if access is allowed.
 *
 * @throws `MissingCredentialsError` if no Credentials are provided.
 * @throws `InvalidCredentialsError` if the provided Credentials are not valid.
 */
export const validateAccess = async (
  credentials: string | null,
  resource: ResourceDescriptor | null,
  validators: Array<Validator>,
): Promise<true> => {
  // If no `Validator`s are configured, proceed.
  if (validators.length === 0) return true;

  // If no `Credentials` are provided, throw a `MissingCredentialsError`.
  if (!credentials) throw new MissingCredentialsError();

  // Run the provided `Credentials` through all configured `Validator` instances.
  const allowed = await Promise.all(
    validators.map(({ validate }) =>
      validate(credentials, resource).catch((err) => {
        if (err instanceof InvalidCredentialsError) return false;
        throw err;
      }),
    ),
  ).then((results) => results.some((allowed) => allowed));

  // If access is not allowed, throw an `InvalidCredentialsError`.
  if (!allowed) throw new InvalidCredentialsError();

  return true;
};
