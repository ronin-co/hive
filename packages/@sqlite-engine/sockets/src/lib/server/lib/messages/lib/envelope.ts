import { Message, type MessageInput, type SerializedMessage } from '@/lib/message';

export interface ServerEnvelopeMessageInput<T> extends MessageInput {
  /**
   * Name of the Channel the Message was sent on.
   */
  channel: string | null;

  /**
   * Payload of the Message.
   */
  payload: T;
}

export interface SerializedServerEnvelopeMessage<T> extends SerializedMessage {
  /**
   * Type of the Message.
   */
  type: typeof ServerEnvelopeMessage.type;

  /**
   * Name of the Channel the Message was sent on.
   */
  channel: string | null;

  /**
   * Payload of the Message.
   */
  payload: T;
}

export class ServerEnvelopeMessage<T> extends Message {
  /**
   * Type of the Message.
   */
  public static readonly type = 'envelope';

  /**
   * Name of the Channel the Message was sent on.
   */
  public readonly channel: string | null;

  /**
   * Payload of the Message.
   */
  public readonly payload: T;

  constructor(config: ServerEnvelopeMessageInput<T>) {
    super(config);

    this.channel = config.channel;
    this.payload = config.payload;
  }

  public toJSON(): SerializedServerEnvelopeMessage<T> {
    return {
      id: this.id,
      ts: this.ts,
      type: ServerEnvelopeMessage.type,
      channel: this.channel,
      payload: this.payload,
    };
  }
}
