import { EventEmitter } from 'node:events';
import type { Logger } from '@sqlite-engine/sdk';
import type { ServerWebSocket } from 'bun';
import type { WebSocketClientConnectionMetadata } from '@/lib/client';
import type { Message } from '@/lib/message';
import { PingMessage } from '@/lib/server/lib/messages';

export type ClientConfig = {
  /**
   * Reference to the raw `ServerWebSocket` instance that the `Client`
   * belongs to.
   */
  socket: ServerWebSocket<WebSocketClientConnectionMetadata>;

  /**
   * `Logger` instance to use for logging.
   */
  logger?: Logger | null | undefined;
};

/**
 * A `Client` represents a connection to a remote `WebSocketClient` instance.
 *
 * It is responsible for handling the connection state and events
 * received from the remote `WebSocketClient` instance.
 */
export class Client<_TPayloadSend = unknown, _TPayloadReceive = unknown> {
  /**
   * Reference to the internal `ServerWebSocket` instance.
   */
  private readonly socket: ServerWebSocket<WebSocketClientConnectionMetadata>;

  /**
   * `Logger` instance to use for logging.
   */
  public readonly logger: Logger | null;

  /**
   * Internal `EventEmitter` instance used to distribute messages received from
   * the client.
   */
  public readonly emitter = new EventEmitter();

  /**
   * Timestamp of the last `pong` message received from the client.
   */
  public lastPongReceived: number | null = null;

  /**
   * Unique identifier for the `Client` instance which does not change during
   * its lifetime.
   */
  public get id(): string {
    return this.socket.data.id;
  }

  /**
   * Either the name or unique identifier of the `Client` instance.
   *
   * If specified during the handshake, the custom name is used.
   */
  public get name(): string {
    return this.socket.data.name ?? this.id;
  }

  /**
   * Set the name of the `Client` instance.
   *
   * @param name Name to set for the `Client` instance.
   */
  public set name(name: string) {
    this.socket.data.name = name;
  }

  constructor(config: ClientConfig) {
    this.socket = config.socket;
    this.logger = config.logger ?? null;
  }

  /**
   * Send a `PingMessage` to the connected `WebSocketClient` instance.
   *
   * @returns `PingMessage` that was sent.
   */
  public ping = (): PingMessage => this.send(new PingMessage());

  /**
   * Send a Message to the connected `WebSocketClient` instance.
   *
   * @param msg Message to send to the `WebSocketClient`.
   *
   * @returns Message that was sent.
   */
  public send = <T extends Message>(msg: T): T => {
    this.socket.send(JSON.stringify(msg.toJSON()));

    this.logger?.debug(`[ws-server] send message to client \`${this.name}\``, {
      labels: {
        component_name: 'ws-server',
      },
      metadata: {
        client_id: this.id,
        client_name: this.name,
        message: JSON.stringify(msg),
      },
    });

    return msg;
  };

  /**
   * Close the connection to the remote `WebSocketClient` instance.
   */
  public close = (): void => {
    this.socket.close();
  };
}
