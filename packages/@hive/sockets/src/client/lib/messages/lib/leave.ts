import { Message, type MessageInput, type SerializedMessage } from '@/message';

export interface LeaveRequestMessageInput extends MessageInput {
  /**
   * Name of the Channel to leave.
   */
  channel: string;
}

export interface SerializedLeaveRequestMessage extends SerializedMessage {
  /**
   * Type of the Message.
   */
  type: typeof LeaveRequestMessage.type;

  /**
   * Name of the Channel to leave.
   */
  channel: string;
}

export class LeaveRequestMessage extends Message {
  /**
   * Type of the Message.
   */
  public static readonly type = 'leave:req';

  /**
   * Name of the Channel to leave.
   */
  public readonly channel: string;

  constructor(config: LeaveRequestMessageInput) {
    super(config);

    this.channel = config.channel;
  }

  public toJSON(): SerializedLeaveRequestMessage {
    return {
      id: this.id,
      ts: this.ts,
      type: LeaveRequestMessage.type,
      channel: this.channel,
    };
  }
}
