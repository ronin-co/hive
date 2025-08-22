import { EventEmitter } from 'node:events';
import type { Auth } from '@hive/sdk/auth';
import { serializeError } from '@hive/sdk/errors';
import type { Logger } from '@hive/sdk/logger';
import { Selector } from '@hive/sdk/selector';
import type { ServerWebSocket } from 'bun';
import type { WebSocketClientConnectionMetadata } from '@/client';
import {
  ClientEnvelopeMessage,
  HandshakeRequestMessage,
  JoinRequestMessage,
  LeaveMessage,
  PongMessage,
  type SerializedClientMessage,
} from '@/client/lib/messages';
import { Channel } from '@/server/lib/channel';
import { Client } from '@/server/lib/client';
import type { WebSocketServerEventMap } from '@/server/lib/events';
import { HandshakeResponseMessage, JoinResponseMessage } from '@/server/lib/messages';

export type WebSocketServerConfig = {
  /**
   * `Logger` instance to use for logging.
   *
   * @default null
   */
  logger?: Logger | null | undefined;

  /**
   * Auth instance to use for authentication.
   *
   * @default null
   */
  auth?: Auth | null | undefined;

  /**
   * Name the `WebSocketServer` identifies itself with.
   *
   * @default `${crypto.randomUUID().split('-')[0]}`
   */
  name?: string | null | undefined;

  /**
   * Interval in milliseconds at which the `WebSocketServer` will send `ping`
   * Messages to connected `WebSocketClient` instances.
   *
   * @default 5_000
   */
  pingInterval?: number | null | undefined;

  /**
   * Threshold in milliseconds at which the `WebSocketServer` will consider a
   * `pong` message from a `WebSocketClient` to be late and terminate the
   * connection.
   *
   * @default 1_000
   */
  pongThreshold?: number | null | undefined;
};

export class WebSocketServer<TPayloadSend = unknown, TPayloadReceive = unknown> {
  public static readonly name = 'ws-server';

  /**
   * `Logger` instance to use for logging.
   */
  private readonly logger: Logger | null;

  /**
   * Auth instance to use for authentication.
   */
  private readonly auth: Auth | null;

  /**
   * Name the `WebSocketServer` identifies itself with.
   */
  private readonly name: string;

  /**
   * Interval in milliseconds at which the `WebSocketServer` will send `ping`
   * messages to connected `WebSocketClient` instances.
   *
   * @default 5_000
   */
  private readonly pingInterval: number;

  /**
   * Threshold in milliseconds at which the `WebSocketServer` will consider a
   * `pong` message from a `WebSocketClient` to be late and terminate the
   * connection.
   *
   * @default 1_000
   */
  private readonly pongThreshold: number;

  /**
   * Internal `EventEmitter` instance used to distribute various kinds
   * of events.
   */
  private readonly emitter = new EventEmitter();

  /**
   * Map containing references to all currently connected `Client` instances.
   *
   * @key Unique client identifier.
   * @value `Client` instance.
   */
  public readonly clients = new Map<string, Client<TPayloadSend, TPayloadReceive>>();

  /**
   * Map used to accelerate the lookup of `Channel` hinstances by their name.
   *
   * @key Unique channel identifier.
   * @value `Channel` instance.
   */
  public readonly channels = new Map<
    '*' | string,
    Channel<TPayloadSend, TPayloadReceive>
  >();

  constructor(config?: WebSocketServerConfig) {
    this.logger = config?.logger ?? null;
    this.name = config?.name ?? `srv-${crypto.randomUUID().split('-')[0]}`;
    this.auth = config?.auth ?? null;
    this.pingInterval = config?.pingInterval ?? 5_000;
    this.pongThreshold = config?.pongThreshold ?? 1_000;

    // Start an interval for sending `ping` to connected `WebSocketClient`
    // instances and closing the connection of those that do not respond
    // in time.
    setInterval(() => {
      for (const client of this.clients.values()) {
        // Send a `PingMessage` to the `WebSocketClient`.
        client.ping();

        // Check if the `WebSocketClient` has responded to the last `ping`
        // message within the given threshold.
        if (
          client.lastPongReceived &&
          Date.now() - client.lastPongReceived > this.pingInterval + this.pongThreshold
        ) {
          client.close();
        }
      }
    }, this.pingInterval);
  }

  /**
   * Handle a `PongMessage` received from a `WebSocketClient`.
   *
   * @param client Reference to the `Client` instance.
   * @param msg `PongMessage` received from the `WebSocketClient`.
   */
  private readonly handlePongMessage = (
    client: Client<TPayloadSend, TPayloadReceive>,
    _msg: PongMessage,
  ) => {
    client.lastPongReceived = Date.now();
  };

  /**
   * Handle a `HandshakeRequestMessage` received from a `WebSocketClient`.
   *
   * @param client Reference to the `Client` instance.
   * @param msg `HandshakeRequestMessage` received from the `WebSocketClient`.
   */
  private readonly handleHandshakeMessage = async (
    client: Client<TPayloadSend, TPayloadReceive>,
    msg: HandshakeRequestMessage,
  ) => {
    // If a name was provided in the message, set it on the `Client`.
    if (msg.name) client.name = msg.name;

    // If an `Auth` instance is configured, validate the provided token against
    // the provided scope.
    const allowed = this.auth
      ? msg.scope
        ? await Promise.all(
            msg.scope.map((scope) =>
              this.auth!.validate({
                resource: new Selector(scope),
                token: msg.token,
              }),
            ),
          )
            .then(() => true)
            .catch((err) => {
              client.send(
                new HandshakeResponseMessage({
                  serverName: this.name,
                  pingInterval: this.pingInterval,
                  pongThreshold: this.pongThreshold,
                  error: serializeError(err as Error),
                }),
              );

              client.close();

              return false;
            })
        : await this.auth!.validate({
            resource: null,
            token: msg.token,
          })
            .then(() => true)
            .catch((err) => {
              client.send(
                new HandshakeResponseMessage({
                  serverName: this.name,
                  pingInterval: this.pingInterval,
                  pongThreshold: this.pongThreshold,
                  error: serializeError(err as Error),
                }),
              );

              client.close();

              return false;
            })
      : true;

    if (allowed) {
      client.send(
        new HandshakeResponseMessage({
          serverName: this.name,
          pingInterval: this.pingInterval,
          pongThreshold: this.pongThreshold,
        }),
      );

      this.logger?.info(
        `[${WebSocketServer.name}] completed handshake with client \`${client.name}\``,
        {
          labels: {
            component_name: WebSocketServer.name,
          },
          metadata: {
            client_id: client.id,
            client_name: client.name,
            client_ping_interval: this.pingInterval.toString(),
            client_pong_threshold: this.pongThreshold.toString(),
          },
        },
      );

      this.emit('internal:handshake', client);
    }
  };

  /**
   * Handle a `JoinRequestMessage` received from a `WebSocketClient`.
   *
   * @param client Reference to the `Client` instance.
   * @param msg `JoinRequestMessage` received from the `WebSocketClient`.
   */
  private readonly handleJoinMessage = async (
    client: Client<TPayloadSend, TPayloadReceive>,
    msg: JoinRequestMessage,
  ) => {
    // If configured, perform authentication.
    if (this.auth) {
      try {
        await this.auth.validate({
          resource: msg.channel ? new Selector(msg.channel) : null,
          token: msg.token,
        });
      } catch (err) {
        client.send(
          new JoinResponseMessage({
            channel: msg.channel,
            error: serializeError(err as Error),
          }),
        );

        this.logger?.info(
          `[${WebSocketServer.name}] client \`${client.name}\` provided invalid token to join channel \`${msg.channel}\``,
          {
            labels: {
              component_name: WebSocketServer.name,
            },
            metadata: {
              client_id: client.id,
              client_name: client.name,
              channel_name: msg.channel,
              error: err instanceof Error ? JSON.stringify(serializeError(err)) : null,
            },
          },
        );

        return;
      }
    }

    // Add the `WebSocketClient` to the `Channel` instance.
    if (this.channels.has(msg.channel)) {
      this.channels.get(msg.channel)!.clients.add(client);
    } else {
      const channel = new Channel<TPayloadSend, TPayloadReceive>({
        name: msg.channel,
      });

      channel.clients.add(client);
      this.channels.set(msg.channel, channel);
    }

    client.send(
      new JoinResponseMessage({
        channel: msg.channel,
        error: null,
      }),
    );

    this.logger?.info(
      `[${WebSocketServer.name}] client \`${client.name}\` joined channel \`${msg.channel}\``,
      {
        labels: {
          component_name: WebSocketServer.name,
        },
        metadata: {
          client_id: client.id,
          client_name: client.name,
          channel_name: msg.channel,
        },
      },
    );

    this.emit('join', client, msg.channel);
  };

  /**
   * Handle a `ClientLeaveMessage` received from a `WebSocketClient`.
   *
   * @param client Reference to the `Client` instance.
   * @param msg `LeaveMessage` received from the `WebSocketClient`.
   */
  private readonly handleLeaveMessage = (
    client: Client<TPayloadSend, TPayloadReceive>,
    msg: LeaveMessage,
  ) => {
    // Remove the `WebSocketClient` from the `Channel` instance.
    this.channels.get(msg.channel)?.clients.delete(client);

    // If no more `WebSocketClient` instances are subscribed to the channel,
    // remove it.
    if (this.channels.get(msg.channel)?.clients.size === 0)
      this.channels.delete(msg.channel);

    this.logger?.info(
      `[${WebSocketServer.name}] client \`${client.name}\` left channel \`${msg.channel}\``,
      {
        labels: {
          component_name: WebSocketServer.name,
        },
        metadata: {
          client_id: client.id,
          client_name: client.name,
          channel_name: msg.channel,
        },
      },
    );

    this.emit('leave', client, msg.channel);
  };

  /**
   * Handle a `ClientEnvelopeMessage` received from a `WebSocketClient`.
   *
   * @param client Reference to the `Client` instance.
   * @param msg `ClientEnvelopeMessage` received from the `WebSocketClient`.
   */
  private readonly handleClientEnvelopeMessage = (
    client: Client<TPayloadSend, TPayloadReceive>,
    msg: ClientEnvelopeMessage<TPayloadReceive>,
  ) => {
    const channel = msg.channel ? this.channels.get(msg.channel) : null;

    // Ignore messages received for an inactive Channel.
    if (!channel) return;

    // Emit the message to the Channel.
    channel.emit('message', client, msg.payload);

    this.emit('message', client, msg.channel, msg.payload);
  };

  /**
   * WebSocket `open` event handler.
   *
   * @param ws Reference to the native `ServerWebSocket` instance.
   */
  public readonly onOpen = (ws: ServerWebSocket<WebSocketClientConnectionMetadata>) => {
    const client = new Client<TPayloadSend, TPayloadReceive>({
      socket: ws,
      logger: this.logger,
    });

    this.clients.set(client.id, client);

    this.logger?.info(
      `[${WebSocketServer.name}] client \`${client.name}\` connected successfully`,
      {
        labels: {
          component_name: WebSocketServer.name,
        },
        metadata: {
          client_id: client.id,
          client_name: client.name,
        },
      },
    );

    this.emit('internal:open', client);
  };

  /**
   * WebSocket `message` event handler.
   *
   * If the raw message cannot be parsed or does not satisfy the expected
   * structure, an error is logged and the message is ignored.
   *
   * @param ws Reference to the native `ServerWebSocket` instance.
   * @param message Message received from the client.
   */
  public readonly onMessage = (
    ws: ServerWebSocket<WebSocketClientConnectionMetadata>,
    msg: string | Buffer<ArrayBufferLike>,
  ) => {
    // Resolve the `Client` instance associated with the `ServerWebSocket`.
    const client = this.clients.get(ws.data.id);

    // If no `Client` instance is associated with the `ServerWebSocket`,
    // ignore the message.
    if (!client) return;

    try {
      // Parse the raw message payload.
      const parsed = JSON.parse(
        typeof msg === 'string' ? msg : Buffer.from(msg).toString(),
      ) as SerializedClientMessage<TPayloadReceive>;

      this.logger?.debug(
        `[${WebSocketServer.name}] received internal message from client \`${client.name}\``,
        {
          labels: {
            component_name: WebSocketServer.name,
          },
          metadata: {
            client_id: client.id,
            client_name: client.name,
            message: JSON.stringify(parsed),
          },
        },
      );

      this.emit('internal:message', client, parsed);

      switch (parsed.type) {
        case PongMessage.type: {
          this.handlePongMessage(client, new PongMessage(parsed));
          break;
        }

        case HandshakeRequestMessage.type: {
          this.handleHandshakeMessage(client, new HandshakeRequestMessage(parsed));
          break;
        }

        case JoinRequestMessage.type: {
          this.handleJoinMessage(client, new JoinRequestMessage(parsed));
          break;
        }

        case LeaveMessage.type: {
          this.handleLeaveMessage(client, new LeaveMessage(parsed));
          break;
        }

        case ClientEnvelopeMessage.type: {
          this.handleClientEnvelopeMessage(
            client,
            new ClientEnvelopeMessage<TPayloadReceive>(parsed),
          );

          break;
        }

        default: {
          break;
        }
      }
    } catch (err) {
      this.logger?.error(
        `[${WebSocketServer.name}] error processing message from client \`${client.name}\`: ${err instanceof Error ? err.message : err}`,
        {
          labels: {
            component_name: WebSocketServer.name,
          },
          metadata: {
            client_id: client.id,
            client_name: client.name,
            error: err instanceof Error ? JSON.stringify(serializeError(err)) : null,
          },
        },
      );
    }
  };

  /**
   * WebSocket `close` event handler.
   *
   * @param ws Reference to the native `ServerWebSocket` instance.
   * @param code Close code.
   * @param reason Close reason.
   */
  public readonly onClose = (
    ws: ServerWebSocket<WebSocketClientConnectionMetadata>,
    code: number,
    reason: string,
  ) => {
    // Resolve the `Client` instance associated with the `ServerWebSocket`.
    const client = this.clients.get(ws.data.id);

    // If no `Client` instance is associated with the `ServerWebSocket`,
    // ignore the event.
    if (!client) return;

    // Unsubscribe the `Client` from all `Channel` instances it was
    // subscribed to.
    for (const channel of this.channels.values()) {
      channel.clients.delete(client);

      // If no more `Client` instances are subscribed to it, remove the
      // `Channel` instance.
      if (channel.clients.size === 0) this.channels.delete(channel.name);
    }

    // Delete the `Client` from the map of connected `Client` instances.
    this.clients.delete(client.id);

    this.logger?.info(
      `[${WebSocketServer.name}] client \`${client.name}\` disconnected (${code}: ${reason})`,
      {
        labels: {
          component_name: WebSocketServer.name,
        },
        metadata: {
          client_id: client.id,
          client_name: client.name,
        },
      },
    );

    this.emit('internal:close', client);
  };

  /**
   * Register a new event listener.
   *
   * @param name Name of the event to listen for.
   * @param listener Function to call when the event is emitted.
   *
   * @returns `this` to allow chaining.
   */
  public on<K extends keyof WebSocketServerEventMap<TPayloadSend, TPayloadReceive>>(
    name: K,
    listener: (
      ...args: WebSocketServerEventMap<TPayloadSend, TPayloadReceive>[K]
    ) => void,
  ): this {
    this.emitter.on(name as string, listener as (...args: Array<unknown>) => void);

    return this;
  }

  /**
   * Remove an event listener.
   *
   * @param name Name of the event to remove the listener from.
   * @param listener Reference to the listener function to remove.
   *
   * @returns `this` to allow chaining.
   */
  public off<K extends keyof WebSocketServerEventMap<TPayloadSend, TPayloadReceive>>(
    name: K,
    listener: (
      ...args: WebSocketServerEventMap<TPayloadSend, TPayloadReceive>[K]
    ) => void,
  ): this {
    this.emitter.off(name as string, listener as (...args: Array<unknown>) => void);

    return this;
  }

  /**
   * Internal method used to emit events through the internal `EventEmitter`.
   *
   * @param name Name of the event to emit.
   * @param ...args Arguments to pass to the event listener.
   */
  private emit = <K extends keyof WebSocketServerEventMap<TPayloadSend, TPayloadReceive>>(
    name: K,
    ...args: WebSocketServerEventMap<TPayloadSend, TPayloadReceive>[K]
  ) => {
    this.emitter.emit(name as string, ...args);
  };
}
