import type { Credentials } from '@sqlite-engine/sdk';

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
