import { Message, type MessageInput, type SerializedMessage } from '@/lib/message';

export interface JoinRequestMessageInput extends MessageInput {
  /**
   * Name of the Channel to join.
   */
  channel: string;

  /**
   * Token to use for authentication.
   *
   * @default null
   */
  token?: string | null | undefined;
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
   * Token to use for authentication.
   */
  token: string | null;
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
   * Token to use for authentication.
   */
  public readonly token: string | null;

  constructor(config: JoinRequestMessageInput) {
    super(config);

    this.channel = config.channel;
    this.token = config.token ?? null;
  }

  public toJSON(): SerializedJoinRequestMessage {
    return {
      id: this.id,
      ts: this.ts,
      type: JoinRequestMessage.type,
      channel: this.channel,
      token: this.token,
    };
  }
}
