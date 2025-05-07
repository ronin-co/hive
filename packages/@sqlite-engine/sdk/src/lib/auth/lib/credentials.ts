type CredentialsConfig = {
  /**
   * Type of the `Credentials`.
   */
  type: string;
};

export abstract class Credentials {
  /**
   * Type of the `Credentials`.
   */
  public readonly type: string;

  constructor(config: CredentialsConfig) {
    this.type = config.type;
  }

  /**
   * Serialize the `Credentials`.
   *
   * Required for transmitting `Credentials` over the network.
   *
   * @returns Promise resolving to the serialized `Credentials`.
   */
  public abstract serialize: () => Promise<string>;

  /**
   * Deserialize previously serialized `Credentials`.
   *
   * @param serialized The serialized `Credentials`.
   *
   * @returns Promise resolving to the deserialized `Credentials`.
   */
  public static deserialize: (serialized: string) => Promise<Credentials>;
}
