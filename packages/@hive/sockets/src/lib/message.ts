export interface MessageInput {
  /**
   * Unique identifier of the Message.
   *
   * @default `crypto.randomUUID()`
   */
  id?: string | null | undefined;

  /**
   * Timestamp of when the Message was created.
   *
   * @default `Date.now()`
   */
  ts?: number | null | undefined;
}

export interface SerializedMessage {
  /**
   * Unique identifier of the Message.
   */
  id: string;

  /**
   * Timestamp of when the Message was created.
   */
  ts: number;
}

export abstract class Message {
  /**
   * Unique identifier of the Message.
   */
  public readonly id: string;

  /**
   * Timestamp of when the Message was created.
   */
  public readonly ts: number;

  constructor(config?: MessageInput) {
    this.id = config?.id ?? crypto.randomUUID();
    this.ts = config?.ts ?? Date.now();
  }

  public abstract toJSON(): SerializedMessage;
}
