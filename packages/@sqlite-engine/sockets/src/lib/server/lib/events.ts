import type { SerializedClientMessage } from '@/lib/client/lib/messages';
import type { Client } from '@/lib/server/lib/client';

/**
 * Map containing all events emitted by a `WebSocketServer` instance.
 */
export interface WebSocketServerEventMap<TPayloadSend, TPayloadReceive> {
  /**
   * Internal event emitted for any WebSocket message received from a connected
   * `WebSocketClient`.
   *
   * @param client Reference to the `Client` instance.
   * @param message Raw message received from the `Client`.
   */
  'internal:message': [
    Client<TPayloadSend, TPayloadReceive>,
    SerializedClientMessage<TPayloadReceive>,
  ];

  /**
   * Internal event emitted when a handshake with a remote `WebSocketClient`
   * has taken place.
   *
   * @param client Reference to the `Client` instance.
   */
  'internal:handshake': [Client<TPayloadSend, TPayloadReceive>];

  /**
   * Internal event emitted when a connection with a `WebSocketClient`
   * has been opened.
   *
   * This event is emitted **before** the `WebSocketClient` initiates a
   * handshake with the `WebSocketServer`.
   */
  'internal:open': [Client<TPayloadSend, TPayloadReceive>];

  /**
   * Internal event emitted when a connection with a `WebSocketClient`
   * has been closed.
   *
   * This event is emitted **before** any cleanup has taken place.
   */
  'internal:close': [Client<TPayloadSend, TPayloadReceive>];

  /**
   * Internal event emitted when an error occurs during the communication
   * with a `WebSocketClient`.
   *
   * @param client Reference to the `Client` instance.
   * @param error Error that occurred.
   */
  'internal:error': [Client<TPayloadSend, TPayloadReceive>, Error];

  /**
   * Emitted when a `WebSocketClient` has successfully connected to the
   * `WebSocketServer`.
   *
   * @param client Reference to the `Client` instance that has connected.
   */
  open: [Client<TPayloadSend, TPayloadReceive>];

  /**
   * Emitted when a `WebSocketClient` has disconnected from the `WebSocketServer`.
   *
   * @param client Reference to the `Client` instance that has disconnected.
   */
  close: [Client<TPayloadSend, TPayloadReceive>];

  /**
   * Emitted when a `WebSocketClient` has successfully joined a Channel.
   *
   * @param client Reference to the `Client` instance.
   * @param channel Name of the Channel the `Client` has joined.
   */
  join: [Client<TPayloadSend, TPayloadReceive>, string];

  /**
   * Emitted when a `WebSocketClient` has successfully left a Channel.
   *
   * @param client Reference to the `Client` instance.
   * @param channel Name of the Channel the `Client` has left.
   */
  leave: [Client<TPayloadSend, TPayloadReceive>, string];

  /**
   * Emitted after a Message has been received from a `WebSocketClient`.
   *
   * @param client Reference to the `Client` instance.
   * @param channel Name of the Channel the Message was received in.
   * @param payload Payload of the received Message.
   */
  message: [Client<TPayloadSend, TPayloadReceive>, string | null, TPayloadReceive];
}
