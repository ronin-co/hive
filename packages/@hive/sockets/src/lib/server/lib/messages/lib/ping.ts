import { Message, type SerializedMessage } from '@/lib/message';

export interface SerializedPingMessage extends SerializedMessage {
  /**
   * Type of the Message.
   */
  type: typeof PingMessage.type;
}

export class PingMessage extends Message {
  /**
   * Type of the Message.
   */
  public static readonly type = 'ping';

  public toJSON(): SerializedPingMessage {
    return {
      id: this.id,
      ts: this.ts,
      type: PingMessage.type,
    };
  }
}
