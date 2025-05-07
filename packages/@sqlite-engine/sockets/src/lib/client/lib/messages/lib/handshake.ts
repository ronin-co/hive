import { Message, type MessageInput, type SerializedMessage } from '@/lib/message';

export interface HandshakeRequestMessageInput extends MessageInput {
  /**
   * Name the `WebSocketClient` identifies itself with.
   */
  name: string;
}

export interface SerializedHandshakeRequestMessage extends SerializedMessage {
  /**
   * Type of the Message.
   */
  type: typeof HandshakeRequestMessage.type;

  /**
   * Name the `WebSocketClient` identifies itself with.
   */
  name: string;
}

export class HandshakeRequestMessage extends Message {
  /**
   * Type of the Message.
   */
  public static readonly type = 'handshake:req';

  /**
   * Name the `WebSocketClient` identifies itself with.
   */
  public readonly name: string;

  constructor(config: HandshakeRequestMessageInput) {
    super(config);

    this.name = config.name;
  }

  public toJSON(): SerializedHandshakeRequestMessage {
    return {
      id: this.id,
      ts: this.ts,
      type: HandshakeRequestMessage.type,
      name: this.name,
    };
  }
}
