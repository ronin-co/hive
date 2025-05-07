import { Message, type MessageInput, type SerializedMessage } from '@/lib/message';

export interface JoinRequestMessageInput extends MessageInput {
  /**
   * Name of the Channel to join.
   */
  channel: string;

  /**
   * Credentials to use for authentication.
   *
   * @default null
   */
  credentials?: string | null | undefined;
}

export interface SerializedJoinRequestMessage extends SerializedMessage {
  /**
   * Type of the Message.
   */
  type: typeof JoinRequestMessage.type;

  /**
   * Name of the Channel to join.
   */
  channel: string;

  /**
   * Credentials to use for authentication.
   */
  credentials: string | null;
}

export class JoinRequestMessage extends Message {
  /**
   * Type of the Message.
   */
  public static readonly type = 'join:req';

  /**
   * Name of the Channel to join.
   */
  public readonly channel: string;

  /**
   * Credentials to use for authentication.
   */
  public readonly credentials: string | null;

  constructor(config: JoinRequestMessageInput) {
    super(config);

    this.channel = config.channel;
    this.credentials = config.credentials ?? null;
  }

  public toJSON(): SerializedJoinRequestMessage {
    return {
      id: this.id,
      ts: this.ts,
      type: JoinRequestMessage.type,
      channel: this.channel,
      credentials: this.credentials,
    };
  }
}
