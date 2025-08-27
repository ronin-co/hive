import type {
  HandshakeResponseMessage,
  SerializedServerMessage,
} from '@/server/lib/messages';

/**
 * Map containing all events emitted by a `WebSocketClient` instance.
 */
export interface WebSocketClientEventMap<TPayloadReceive>
  extends Record<string, unknown> {
  /**
   * Internal event emitted for any WebSocket message received from the remote
   * `WebSocketServer`.
   *
   * @param message Raw body of the message received from the remote.
   */
  'internal:message': SerializedServerMessage<TPayloadReceive>;

  /**
   * Internal event emitted when the `WebSocketClient` has successfully
   * completed the handshake with the remote `WebSocketServer`.
   *
   * @param payload Received `HandshakeResponseMessage`.
   */
  'internal:handshake': HandshakeResponseMessage;

  /**
   * Internal event emitted when a connection attempt to the remote
   * `WebSocketServer` is made.
   *
   * @param details Details about the connection attempt.
   */
  'internal:connection-attempt': {
    attempt: number;
    delay: number;
  };

  /**
   * Internal event emitted when the connection to the remote `WebSocketServer`
   * has been opened.
   *
   * This event is emitted **before** the handshake with the remote
   * `WebSocketServer` is initiated.
   */
  'internal:open': unknown;

  /**
   * Internal event emitted when the connection to the remote `WebSocketServer`
   * has been closed.
   *
   * This event is emitted **before** any cleanup has taken place.
   */
  'internal:close': unknown;

  /**
   * Internal event emitted when an error occurs during the connection with
   * the remote `WebSocketServer`.
   *
   * @param error `Error` that occurred.
   */
  'internal:error': Error;

  /**
   * Emitted when the `WebSocketClient` has successfully connected to the
   * remote `WebSocketServer`.
   */
  open: unknown;

  /**
   * Emitted when the `WebSocketClient` has closed the connection to the
   * remote `WebSocketServer`.
   */
  close: unknown;

  /**
   * Emitted after the `WebSocketClient` has successfully joined a Channel.
   *
   * @param channel Name of the Channel the `WebSocketClient` has joined.
   */
  join: string;

  /**
   * Emitted after the `WebSocketClient` has successfully left a Channel.
   *
   * @param channel Name of the Channel the `WebSocketClient` has left.
   */
  leave: string;

  /**
   * Emitted after a Message has been received from the remote `WebSocketServer`.
   *
   * @param channel Name of the Channel the Message was received in.
   * @param payload Payload of the received Message.
   */
  message: {
    channel: string | null;
    payload: TPayloadReceive;
  };

  [key: symbol]: unknown;
}
