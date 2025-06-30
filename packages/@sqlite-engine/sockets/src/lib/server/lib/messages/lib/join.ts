import type { SerializedError } from '@sqlite-engine/sdk';
import { Message, type MessageInput, type SerializedMessage } from '@/lib/message';

export interface JoinResponseMessageInput extends MessageInput {
  /**
   * Name of the Channel the Client attempted to join.
   */
  channel: string;

  /**
   * If the join attempt was unsuccessful, a serialized `Error`.
   */
  error: SerializedError | null;
}

export interface SerializedJoinResponseMessage extends SerializedMessage {
  /**
   * Type of the Message.
   */
  type: typeof JoinResponseMessage.type;

  /**
   * Name of the Channel the Client attempted to join.
   */
  channel: string;

  /**
   * If the join attempt was unsuccessful, a serialized `Error`.
   */
  error: SerializedError | null;
}

export class JoinResponseMessage extends Message {
  /**
   * Type of the Message.
   */
  public static readonly type = 'join:res';

  /**
   * Name of the Channel the Client attempted to join.
   */
  public readonly channel: string;

  /**
   * If the join attempt was unsuccessful, a serialized `Error`.
   */
  public readonly error: SerializedError | null;

  constructor(config: JoinResponseMessageInput) {
    super(config);

    this.channel = config.channel;
    this.error = config.error;
  }

  public toJSON(): SerializedJoinResponseMessage {
    return {
      id: this.id,
      ts: this.ts,
      type: JoinResponseMessage.type,
      channel: this.channel,
      error: this.error,
    };
  }
}
