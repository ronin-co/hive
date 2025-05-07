import { Message, type SerializedMessage } from '@/lib/message';

export interface SerializedPongMessage extends SerializedMessage {
  /**
   * Type of the Message.
   */
  type: typeof PongMessage.type;
}

export class PongMessage extends Message {
  /**
   * Type of the Message.
   */
  public static readonly type = 'pong';

  public toJSON(): SerializedPongMessage {
    return {
      id: this.id,
      ts: this.ts,
      type: PongMessage.type,
    };
  }
}
