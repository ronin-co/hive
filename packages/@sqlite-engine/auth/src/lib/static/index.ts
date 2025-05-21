import {
  Credentials,
  InvalidCredentialsError,
  type Selector,
  type Validator,
} from '@sqlite-engine/sdk';

export class StaticCredentials implements Credentials {
  /**
   * Type of the `Credentials`.
   */
  public readonly type = 'static';

  /**
   * Raw secret value.
   */
  private readonly secret: string;

  constructor(secret: string) {
    this.secret = secret;
  }

  public readonly serialize = async (): Promise<string> => Promise.resolve(this.secret);

  static deserialize = async (serialized: string): Promise<StaticCredentials> =>
    Promise.resolve(new StaticCredentials(serialized));
}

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
    _resource: Selector | null,
  ): Promise<void> => {
    const serialized =
      credentials instanceof Credentials ? await credentials.serialize() : credentials;

    if (!this.secrets.has(serialized)) throw new InvalidCredentialsError();
  };
}
