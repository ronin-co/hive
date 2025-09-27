import type { SerializedError } from '@hive/sdk/errors';
import { Message, type MessageInput, type SerializedMessage } from '@/message';

export interface LeaveResponseMessageInput extends MessageInput {
  /**
   * Name of the Channel the Client attempted to join.
   */
  channel: string;

  /**
   * If the join attempt was unsuccessful, a serialized `Error`.
   */
  error: SerializedError | null;
}

export interface SerializedLeaveResponseMessage extends SerializedMessage {
  /**
   * Type of the Message.
   */
  type: typeof LeaveResponseMessage.type;

  /**
   * Name of the Channel the Client attempted to join.
   */
  channel: string;

  /**
   * If the join attempt was unsuccessful, a serialized `Error`.
   */
  error: SerializedError | null;
}

export class LeaveResponseMessage extends Message {
  /**
   * Type of the Message.
   */
  public static readonly type = 'leave:res';

  /**
   * Name of the Channel the Client attempted to join.
   */
  public readonly channel: string;

  /**
   * If the join attempt was unsuccessful, a serialized `Error`.
   */
  public readonly error: SerializedError | null;

  constructor(config: LeaveResponseMessageInput) {
    super(config);

    this.channel = config.channel;
    this.error = config.error;
  }

  public toJSON(): SerializedLeaveResponseMessage {
    return {
      id: this.id,
      ts: this.ts,
      type: LeaveResponseMessage.type,
      channel: this.channel,
      error: this.error,
    };
  }
}
