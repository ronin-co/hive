import { EventEmitter } from 'node:events';
import {
  deserializeError,
  KNOWN_ERRORS,
  NetworkError,
  serializeError,
} from '@hive/sdk/errors';
import type { Logger } from '@hive/sdk/logger';
import type { Selector } from '@hive/sdk/selector';
import { Channel } from '@/client/lib/channel';
import type { WebSocketClientEventMap } from '@/client/lib/events';
import { HandshakeRequestMessage, PongMessage } from '@/client/lib/messages';
import type { Message } from '@/message';
import {
  HandshakeResponseMessage,
  PingMessage,
  type SerializedHandshakeResponseMessage,
  type SerializedServerMessage,
  ServerEnvelopeMessage,
} from '@/server/lib/messages';

export type WebSocketClientConnectionMetadata = {
  /**
   * Unique identifier for the connected `WebSocketClient`.
   */
  id: string;

  /**
   * Name the connected `WebSocketClient` identifies itself with.
   */
  name: string | null;
};

export type WebSocketClientConfig = {
  /**
   * URL of the `WebSocketServer` to connect to.
   */
  url: string;

  /**
   * `Logger` instance to use for logging.
   *
   * @default null
   */
  logger?: Logger | null | undefined;

  /**
   * Token to use for authentication.
   *
   * @default null
   */
  token?: string | null | undefined;

  /**
   * Name the `WebSocketClient` identifies itself with.
   *
   * @default `${crypto.randomUUID().split('-')[0]}`
   */
  name?: string | null | undefined;
};

export class WebSocketClient<TPayloadSend = unknown, TPayloadReceive = unknown> {
  public static readonly name = 'ws-client';

  /**
   * URL of the `WebSocketServer` to connect to.
   */
  private readonly url: string;

  /**
   * `Logger` instance to use for logging.
   */
  private readonly logger: Logger | null = null;

  /**
   * Token to use for authentication.
   */
  private readonly token: string | null = null;

  /**
   * Name the `WebSocketClient` identifies itself with.
   */
  public readonly name: string;

  /**
   * Internal counter keeping track of the number of connection attempts.
   */
  private connectionAttempts = 0;

  /**
   * Internal reference to the Promise returned by the `connect` method, used to
   * debounce concurrent connection attempts.
   *
   * Has a value of `null` if no connection attempt is pending.
   */
  private connectionAttempt: Promise<WebSocket> | null = null;

  /**
   * Internal reference to the timeout used to abort an ongoing connection
   * attempt.
   *
   * Has a value of `null` if no connection is currently being attempted.
   */
  private connectionAttemptTimeout: ReturnType<typeof setTimeout> | null = null;

  /**
   * Interval responsible for responding to `ping` messages sent by the
   * remote `WebSocketServer`.
   */
  private pingCheckInterval: ReturnType<typeof setInterval> | null = null;

  /**
   * Timestamp of the last `ping` message received from the remote
   * `WebSocketServer`.
   */
  private lastPingReceived: number | null = null;

  /**
   * Name the remote `WebSocketServer` identified itself with.
   */
  public remoteName: string | null = null;

  /**
   * Internal `EventEmitter` instance used to distribute messages received
   * from the server.
   */
  private readonly emitter = new EventEmitter();

  /**
   * Reference to the raw `WebSocket` instance.
   */
  public ws: WebSocket | null = null;

  /**
   * Map containing references to all Channels the `WebSocketClient` is
   * subscribed to.
   */
  public readonly channels = new Map<string, Channel<TPayloadSend, TPayloadReceive>>();

  /**
   * Boolean indicating whether the connection was closed manually.
   */
  private manualClose = false;

  /**
   * Current state of the client. Derived directly from the underlying
   * `WebSocket` instance.
   */
  public get state(): 'connecting' | 'connected' | 'disconnecting' | 'disconnected' {
    switch (this.ws?.readyState) {
      case WebSocket.CONNECTING:
        return 'connecting';
      case WebSocket.OPEN:
        return 'connected';
      case WebSocket.CLOSING:
        return 'disconnecting';
      default:
        return 'disconnected';
    }
  }

  constructor(config: WebSocketClientConfig) {
    this.logger = config.logger ?? null;
    this.url = config.url;
    this.token = config.token ?? null;
    this.name = config.name ?? (crypto.randomUUID().split('-')[0] as string);
  }

  /**
   * Handle a `PingMessage` received from the remote `WebSocketServer`.
   *
   * @param msg `PingMessage` received from the remote.
   */
  private readonly handlePingMessage = (_msg: PingMessage) => {
    this.lastPingReceived = Date.now();

    this.send(new PongMessage());
  };

  /**
   * Handle a `ServerEnvelopeMessage` received from the remote `WebSocketServer`.
   *
   * @param msg `ServerEnvelopeMessage` received from the remote.
   */
  private readonly handleEnvelopeMessage = (
    msg: ServerEnvelopeMessage<TPayloadReceive>,
  ) => {
    const channel = msg.channel ? this.channels.get(msg.channel) : null;

    // Ignore messages received for an inactive Channel.
    if (!channel) return;

    // Emit the message to the Channel.
    channel.emit('message', msg.payload);

    this.logger?.debug(
      `[${WebSocketClient.name}] received message in channel \`${msg.channel}\``,
      {
        labels: {
          component_name: WebSocketClient.name,
        },
        metadata: {
          remote_url: this.url,
          remote_name: this.remoteName,
          channel_name: msg.channel,
          message: JSON.stringify(msg.payload),
        },
      },
    );

    this.emit('message', msg.channel, msg.payload);
  };

  /**
   * WebSocket `message` event handler.
   *
   * If the raw message cannot be parsed or does not satisfy the expected
   * structure, an error is logged and the message is ignored.
   *
   * @param event Message event.
   */
  private readonly onMessage = (event: WebSocketEventMap['message']) => {
    try {
      // Parse the raw Message payload.
      const parsed = JSON.parse(
        typeof event.data === 'string' ? event.data : Buffer.from(event.data).toString(),
      ) as SerializedServerMessage<TPayloadReceive>;

      // Handle the received Message based on its type.
      switch (parsed.type) {
        case PingMessage.type: {
          this.handlePingMessage(new PingMessage(parsed));
          break;
        }

        case ServerEnvelopeMessage.type: {
          this.handleEnvelopeMessage(new ServerEnvelopeMessage(parsed));
          break;
        }

        default: {
          break;
        }
      }

      this.logger?.debug(`[${WebSocketClient.name}] received message from remote`, {
        labels: {
          component_name: WebSocketClient.name,
        },
        metadata: {
          remote_url: this.url,
          remote_name: this.remoteName,
          message: JSON.stringify(parsed),
        },
      });

      // Emit the internal message event for any received message after parsing.
      this.emit('internal:message', parsed);
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));

      this.logger?.error(
        `[${WebSocketClient.name}] error processing message from remote: ${error.message}`,
        {
          labels: {
            component_name: WebSocketClient.name,
          },
          metadata: {
            remote_url: this.url,
            remote_name: this.remoteName,
            error: JSON.stringify(serializeError(error)),
          },
        },
      );

      this.emit('internal:error', error);
    }
  };

  /**
   * WebSocket `close` event handler.
   *
   * @param event Close event.
   */
  private readonly onClose = (_event: WebSocketEventMap['close']) => {
    // Mark all active Channels as inactive.
    for (const channel of this.channels.values()) channel.active = false;

    this.logger?.info(`[${WebSocketClient.name}] connection to remote closed`, {
      labels: {
        component_name: WebSocketClient.name,
      },
      metadata: {
        remote_url: this.url,
        remote_name: this.remoteName,
      },
    });

    this.emit('internal:close');

    const shouldReconnect = !this.manualClose;
    this.manualClose = false;

    // Emit the public close event.
    this.emit('close');

    // Clean up the connection and do attempt to reconnect.
    if (shouldReconnect) return this.close(true);
  };

  /**
   * WebSocket `error` event handler.
   *
   * @param event Error event.
   */
  private readonly onError = (event: WebSocketEventMap['error']) => {
    const msg = 'message' in event ? event.message : 'unknown';
    const err = new NetworkError(`Error during communication with remote: ${msg}`);

    this.logger?.error(
      `[${WebSocketClient.name}] error during communication with remote: ${msg}`,
      {
        labels: {
          component_name: WebSocketClient.name,
        },
        metadata: {
          remote_url: this.url,
          remote_name: this.remoteName,
          error: JSON.stringify(serializeError(err)),
        },
      },
    );

    this.emit('internal:error', err);
  };

  /**
   * Perform a handshake with the remote `WebSocketServer`.
   *
   * @param opts Optional configuration object.
   * @param opts.scope Optional `Selector` of the scope to join.
   * @param opts.token Optional token to use for authentication.
   *
   * @returns Promise resolving with the payload of the received
   * `ServerHandshakeResponseMessage`.
   *
   * @throws `Error` if the `WebSocketClient` is not in a `connected` state.
   * @throws `Error` if the handshake request times out.
   */
  private readonly handshake = async (opts?: {
    scope?: Array<Selector['key']> | null | undefined;
    token?: string | null | undefined;
  }): Promise<SerializedHandshakeResponseMessage> => {
    return new Promise<SerializedHandshakeResponseMessage>((resolve, reject) => {
      const scope = opts?.scope ?? null;
      const token = opts?.token ?? this.token ?? null;

      const timeout = setTimeout(() => {
        const err = new Error('Handshake timed out after 1000ms.');

        this.logger?.error(`[${WebSocketClient.name}] handshake timed out after 1000ms`, {
          labels: {
            component_name: WebSocketClient.name,
          },
          metadata: {
            remote_url: this.url,
            remote_name: this.remoteName,
            error: JSON.stringify(serializeError(err)),
          },
        });

        this.emit('internal:error', err);

        // Close the connection and attempt to reconnect.
        this.close(true);

        reject(err);
      }, 1000);

      // Send a `HandshakeRequestMessage` to the remote `WebSocketServer`.
      this.send(
        new HandshakeRequestMessage({
          name: this.name,
          scope,
          token,
        }),
      );

      // Handle the received `HandshakeResponseMessage`.
      const listener = (received: SerializedServerMessage<TPayloadReceive>) => {
        if (received.type !== 'handshake:res') return;

        clearTimeout(timeout);
        this.off('internal:message', listener);

        // If the handshake failed, reject the Promise.
        if (received.error) {
          const err = deserializeError(received.error, KNOWN_ERRORS);

          this.emit('internal:error', err);
          reject(err);

          return;
        }

        // If a previous ping interval was set, clear it.
        if (this.pingCheckInterval) clearInterval(this.pingCheckInterval);

        // Set the timestamp of when the last `ping` message was received.
        this.lastPingReceived = Date.now();

        // Set the name the remote `WebSocketServer` identified itself with.
        this.remoteName = received.serverName;

        // Set a new interval to check if `pong` messages are received in time.
        this.pingCheckInterval = setInterval(() => {
          if (
            Date.now() - this.lastPingReceived! >
            received.pingInterval + received.pongThreshold
          ) {
            const err = new NetworkError('Ping timed out.');

            this.logger?.error(`[${WebSocketClient.name}] ping timed out`, {
              labels: {
                component_name: WebSocketClient.name,
              },
              metadata: {
                remote_url: this.url,
                remote_name: this.remoteName,
                error: JSON.stringify(serializeError(err)),
              },
            });

            this.emit('internal:error', err);

            // Close the connection and attempt to reconnect.
            this.close(true);
          }
        }, received.pingInterval);

        this.logger?.info(`[${WebSocketClient.name}] completed handshake with remote`, {
          labels: {
            component_name: WebSocketClient.name,
          },
          metadata: {
            remote_url: this.url,
            remote_name: this.remoteName,
          },
        });

        this.emit('internal:handshake', new HandshakeResponseMessage(received));

        resolve(received);
      };

      this.on('internal:message', listener);
    });
  };

  /**
   * Send a message to the remote `WebSocketServer`.
   *
   * @param msg Message to send to the remote.
   *
   * @returns Message that was sent.
   *
   * @throws `NetworkError` if the `WebSocketClient` is not connected.
   */
  public readonly send = <T extends Message>(msg: T): T => {
    if (!this.ws || this.state !== 'connected')
      throw new NetworkError(
        '`WebSocketClient` is not connected, unable to send message.',
      );

    this.ws.send(JSON.stringify(msg.toJSON()));

    this.logger?.debug(`[${WebSocketClient.name}] sent message to remote`, {
      labels: {
        component_name: WebSocketClient.name,
      },
      metadata: {
        remote_url: this.url,
        remote_name: this.remoteName,
        message: JSON.stringify(msg),
      },
    });

    return msg;
  };

  /**
   * Establish a connection to the configured remote `WebSocketServer`.
   *
   * If a connection attempt is already ongoing, the ongoing attempt is
   * returned instead.
   *
   * If a connection is already open, the existing native `WebSocket` instance
   * is returned immediately.
   *
   * @param opts Optional configuration object.
   * @param opts.scope Optional `Selector` of the scope to join.
   * @param opts.token Optional token to use for authentication.
   *
   * @returns Promise resolving a native `WebSocket` instance.
   */
  public readonly connect = async (opts?: {
    scope?: Array<Selector['key']> | null | undefined;
    token?: string | null | undefined;
  }): Promise<WebSocket> => {
    if (this.connectionAttempt) return this.connectionAttempt;
    if (this.ws) return this.ws;

    this.connectionAttempt = new Promise<WebSocket>((resolve, reject) => {
      const scope = opts?.scope ?? null;
      const token = opts?.token ?? this.token ?? null;

      this.ws = new WebSocket(this.url);
      const socket = this.ws;

      // Abort the connection attempt after 1000ms and retry.
      this.connectionAttemptTimeout = setTimeout(() => {
        // Close the connection to the remote `WebSocketServer`.
        this.ws?.close();
        this.ws = null;

        // Cancel the ongoing connection attempt.
        this.connectionAttempt = null;
        this.connectionAttemptTimeout = null;

        const err = new Error(
          `Connection to remote \`${this.url}\` timed out after 1000ms`,
        );

        this.logger?.error(
          `[${WebSocketClient.name}] connection attempt timed out after 1000ms`,
          {
            labels: {
              component_name: WebSocketClient.name,
            },
            metadata: {
              remote_url: this.url,
              remote_name: this.remoteName,
              error: JSON.stringify(serializeError(err)),
            },
          },
        );

        this.emit('internal:error', err);

        reject(err);
      }, 1000);

      socket.onopen = async () => {
        // Clear the timeout used to abort the connection attempt.
        clearTimeout(this.connectionAttemptTimeout!);
        this.connectionAttemptTimeout = null;

        // Clear the reference to the Promise returned by the `connect` method.
        this.connectionAttempt = null;

        // Reset the connection attempts counter.
        this.connectionAttempts = 0;

        this.logger?.info(`[${WebSocketClient.name}] established connection to remote`, {
          labels: {
            component_name: WebSocketClient.name,
          },
          metadata: {
            remote_url: this.url,
            remote_name: this.remoteName,
          },
        });

        this.emit('internal:open');

        try {
          await this.handshake({ scope, token });

          // Emit the public `open` event after the handshake has been completed.
          this.emit('open');

          resolve(socket);
        } catch (err) {
          reject(err);
        }
      };

      socket.onerror = (event) => this.onError(event);
      socket.onmessage = (event) => this.onMessage(event);
      socket.onclose = (event) => this.onClose(event);
    });

    return this.connectionAttempt;
  };

  /**
   * Close the connection to the remote `WebSocketServer`.
   *
   * @param reconnect Boolean indicating whether to attempt to reconnect after
   * closing the connection.
   *
   * @returns Promise resolving when the connection has been closed.
   */
  public readonly close = async (reconnect = false): Promise<void> => {
    this.manualClose = !reconnect;

    // Close the connection to the remote `WebSocketServer`.
    this.ws?.close();
    this.ws = null;

    // Cancel the ongoing connection attempt.
    if (this.connectionAttemptTimeout) clearTimeout(this.connectionAttemptTimeout);
    this.connectionAttempt = null;
    this.connectionAttemptTimeout = null;

    // Cancel the ping check interval.
    if (this.pingCheckInterval) clearInterval(this.pingCheckInterval);

    // Only attempt to reconnect if the closure wasn't manual and reconnection is enabled.
    if (reconnect) {
      this.connectionAttempts++;

      if (this.connectionAttempts > 8) {
        const err = new NetworkError('Maximum connection attempts reached.');

        this.logger?.error(
          `[${WebSocketClient.name}] maximum connection attempts reached`,
          {
            labels: {
              component_name: WebSocketClient.name,
            },
            metadata: {
              remote_url: this.url,
              remote_name: this.remoteName,
              error: JSON.stringify(serializeError(err)),
            },
          },
        );

        this.emit('internal:error', err);

        throw err;
      }

      // Apply an exponential backoff to the connection attempt.
      const delay = 100 * 2 ** (this.connectionAttempts - 1);

      this.logger?.info(`[${WebSocketClient.name}] retrying connection in ${delay}ms`, {
        labels: {
          component_name: WebSocketClient.name,
        },
        metadata: {
          remote_url: this.url,
          remote_name: this.remoteName,
          connection_attempt_current: this.connectionAttempts.toString(),
          connection_attempt_max: '8',
          connection_attempt_delay: delay.toString(),
        },
      });

      this.emit('internal:connection-attempt', {
        attempt: this.connectionAttempts,
        delay,
      });

      await new Promise((resolve) => setTimeout(resolve, delay));

      await this.connect({
        scope: Array.from(this.channels.keys()),
        token: this.token,
      }).catch((err) => {
        this.logger?.warn(`[${WebSocketClient.name}] connection attempt failed`, {
          labels: {
            component_name: WebSocketClient.name,
          },
          metadata: {
            remote_url: this.url,
            remote_name: this.remoteName,
            error: JSON.stringify(serializeError(err)),
          },
        });

        this.emit('internal:error', err);
      });
    }
  };

  /**
   * Join a Channel.
   *
   * @param name Name of the Channel to join.
   *
   * @returns Promise resolving the joined `Channel`.
   *
   * @throws `Error` if the `WebSocketClient` is not connected.
   * @throws `Error` if an error occurs during the join attempt.
   */
  public readonly join = async (
    name: string,
  ): Promise<Channel<TPayloadSend, TPayloadReceive>> => {
    let channel = this.channels.get(name);

    // If the `Channel` is already active, return early.
    if (channel?.active) return channel;

    // If the `Channel` does not exist yet, create it.
    if (!channel) {
      channel = new Channel({ client: this, name, token: this.token });
      this.channels.set(name, channel);
    }

    // Join the `Channel`.
    await channel.join();

    this.logger?.info(`[${WebSocketClient.name}] joined channel \`${name}\``, {
      labels: {
        component_name: WebSocketClient.name,
      },
      metadata: {
        remote_url: this.url,
        remote_name: this.remoteName,
        channel_name: name,
      },
    });

    this.emit('join', name);

    return channel;
  };

  /**
   * Leave a Channel.
   *
   * @param name Name of the Channel to leave.
   *
   * @returns Promise resolving when the remote `WebSocketServer` has
   * acknowledged the leave request.
   */
  public readonly leave = async (name: string): Promise<void> => {
    const channel = this.channels.get(name);

    // If the `Channel` does not exist or is not active, return early.
    if (!channel?.active) return Promise.resolve();

    // Leave the `Channel`.
    await channel.leave();

    this.logger?.info(`[${WebSocketClient.name}] left channel \`${name}\``, {
      labels: {
        component_name: WebSocketClient.name,
      },
      metadata: {
        remote_url: this.url,
        remote_name: this.remoteName,
        channel_name: name,
      },
    });

    this.emit('leave', name);
  };

  /**
   * Register a new event listener.
   *
   * @param event Name of the event to listen for.
   * @param listener Function to call when the event is emitted.
   *
   * @returns `this` to allow chaining.
   */
  public on<K extends keyof WebSocketClientEventMap<TPayloadReceive>>(
    event: K,
    listener: (...args: WebSocketClientEventMap<TPayloadReceive>[K]) => void,
  ) {
    this.emitter.on(event as string, listener as (...args: Array<unknown>) => void);
    return this;
  }

  /**
   * Remove an event listener.
   *
   * @param event Name of the event to remove the listener from.
   * @param listener Function to remove from the event.
   *
   * @returns `this` to allow chaining.
   */
  public off<K extends keyof WebSocketClientEventMap<TPayloadReceive>>(
    event: K,
    listener: (...args: WebSocketClientEventMap<TPayloadReceive>[K]) => void,
  ) {
    this.emitter.off(event as string, listener as (...args: Array<unknown>) => void);
    return this;
  }

  /**
   * Internal method to emit events through the internal `EventEmitter`.
   *
   * @param event Name of the event to emit.
   * @param ...args Arguments to pass to the event listener.
   */
  public readonly emit = <K extends keyof WebSocketClientEventMap<TPayloadReceive>>(
    event: K,
    ...args: WebSocketClientEventMap<TPayloadReceive>[K]
  ) => {
    this.emitter.emit(event as string, ...args);
  };
}
