import type { Credentials } from '@/lib/auth/lib/credentials';
import type { ResourceDescriptor } from '@/lib/descriptor';

type ValidatorConfig = {
  /**
   * Type of `Credentials` that this `Validator` can validate.
   */
  type: string;
};

export abstract class Validator {
  /**
   * Type of `Credentials` that this `Validator` can validate.
   */
  public readonly type: string;

  constructor(config: ValidatorConfig) {
    this.type = config.type;
  }

  /**
   * Validate Resource access for the provided serialized or deserialized
   * `Credentials`.
   *
   * @param credentials The serialized or deserial ized `Credentials` to validate.
   * @param resource Descriptor of the Resource that access is being validated
   * for or `null` if root access is required.
   *
   * @returns Promise resolving if the provided `Credentials` are given access.
   *
   * @throws `InvalidCredentialsError` if the provided `Credentials` are not
   * valid.
   */
  public abstract validate: (
    credentials: string | Credentials,
    resource: ResourceDescriptor | null,
  ) => Promise<void>;
}
