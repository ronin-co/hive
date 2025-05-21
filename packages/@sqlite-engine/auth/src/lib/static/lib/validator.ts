import {
  Credentials,
  InvalidCredentialsError,
  type ResourceDescriptor,
  type Validator,
} from '@sqlite-engine/sdk';

export class StaticValidator implements Validator {
  /**
   * Type of `Credentials` that this `Validator` can validate.
   */
  public readonly type = 'static';

  /**
   * List of allowed secrets.
   */
  private readonly secrets: Set<string>;

  constructor(secrets: Array<string>) {
    this.secrets = new Set(secrets);
  }

  public readonly validate = async (
    credentials: string | Credentials,
    _resource: ResourceDescriptor | null,
  ): Promise<void> => {
    const serialized =
      credentials instanceof Credentials ? await credentials.serialize() : credentials;

    if (!this.secrets.has(serialized)) throw new InvalidCredentialsError();
  };
}
