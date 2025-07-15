import { Message, type MessageInput, type SerializedMessage } from '@/lib/message';

export interface LeaveMessageInput extends MessageInput {
  /**
   * Name of the Channel to leave.
   */
  channel: string;
}

export interface SerializedLeaveMessage extends SerializedMessage {
  /**
   * Type of the Message.
   */
  type: typeof LeaveMessage.type;

  /**
   * Name of the Channel to leave.
   */
  channel: string;
}

export class LeaveMessage extends Message {
  /**
   * Type of the Message.
   */
  public static readonly type = 'leave';

  /**
   * Name of the Channel to leave.
   */
  public readonly channel: string;

  constructor(config: LeaveMessageInput) {
    super(config);

    this.channel = config.channel;
  }

  public toJSON(): SerializedLeaveMessage {
    return {
      id: this.id,
      ts: this.ts,
      type: LeaveMessage.type,
      channel: this.channel,
    };
  }
}
