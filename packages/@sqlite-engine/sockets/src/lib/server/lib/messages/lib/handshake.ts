import type { SerializedError } from '@sqlite-engine/sdk';
import { Message, type MessageInput, type SerializedMessage } from '@/lib/message';

export interface HandshakeResponseMessageInput extends MessageInput {
  /**
   * Name the `WebSocketServer` identifies itself with.
   */
  serverName: string;

  /**
   * Interval in milliseconds between `ping` messages.
   */
  pingInterval: number;

  /**
   * Threshold in milliseconds at which the `WebSocketServer` will consider a
   * `pong` message from a `WebSocketClient` to be late and terminate the
   * connection.
   */
  pongThreshold: number;

  /**
   * If the handshake attempt was unsuccessful, a serialized `Error`.
   */
  error?: SerializedError | null | undefined;
}

export interface SerializedHandshakeResponseMessage extends SerializedMessage {
  /**
   * Type of the Message.
   */
  type: typeof HandshakeResponseMessage.type;

  /**
   * Name the `WebSocketServer` identifies itself with.
   */
  serverName: string;

  /**
   * Interval in milliseconds between `ping` messages.
   */
  pingInterval: number;

  /**
   * Threshold in milliseconds at which the `WebSocketServer` will consider a
   * `pong` message from a `WebSocketClient` to be late and terminate the
   * connection.
   */
  pongThreshold: number;

  /**
   * If the handshake attempt was unsuccessful, a serialized `Error`.
   */
  error: SerializedError | null;
}

export class HandshakeResponseMessage extends Message {
  /**
   * Type of the Message.
   */
  public static readonly type = 'handshake:res';

  /**
   * Name the `WebSocketServer` identifies itself with.
   */
  public readonly serverName: string;

  /**
   * Interval in milliseconds between `ping` messages.
   */
  public readonly pingInterval: number;

  /**
   * Threshold in milliseconds at which the `WebSocketServer` will consider a
   * `pong` message from a `WebSocketClient` to be late and terminate the
   * connection.
   */
  public readonly pongThreshold: number;

  /**
   * If the handshake attempt was unsuccessful, a serialized `Error`.
   */
  public readonly error: SerializedError | null;

  constructor(config: HandshakeResponseMessageInput) {
    super(config);

    this.serverName = config.serverName;
    this.pingInterval = config.pingInterval;
    this.pongThreshold = config.pongThreshold;
    this.error = config.error ?? null;
  }

  public toJSON(): SerializedHandshakeResponseMessage {
    return {
      id: this.id,
      ts: this.ts,
      type: HandshakeResponseMessage.type,
      serverName: this.serverName,
      pingInterval: this.pingInterval,
      pongThreshold: this.pongThreshold,
      error: this.error,
    };
  }
}
