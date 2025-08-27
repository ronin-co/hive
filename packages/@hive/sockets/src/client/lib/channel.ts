import { deserializeError, KNOWN_ERRORS, NetworkError } from '@hive/sdk/errors';
import type { Listener } from '@hive/sdk/events';
import mitt, { type Emitter } from 'mitt';
import type { WebSocketClient } from '@/client';
import {
  ClientEnvelopeMessage,
  JoinRequestMessage,
  LeaveMessage,
} from '@/client/lib/messages';
import type { Message } from '@/message';
import type { SerializedServerMessage } from '@/server/lib/messages';

export interface ChannelConfig<TPayloadSend, TPayloadReceive> {
  /**
   * Reference to the `WebSocketClient` instance.
   */
  client: WebSocketClient<TPayloadSend, TPayloadReceive>;

  /**
   * Unique name of the Channel.
   */
  name: string;

  /**
   * Token to use for authentication when joining the Channel.
   */
  token?: string | null | undefined;
}

export interface ChannelEventMap<TPayloadReceive> extends Record<string, unknown> {
  /**
   * Emitted when a Message is received in the Channel.
   *
   * @param payload Payload of the Message that was received.
   */
  message: TPayloadReceive;

  [key: symbol]: unknown;
}

export class Channel<TPayloadSend = unknown, TPayloadReceive = unknown> {
  /**
   * Reference to the `WebSocketClient` instance.
   */
  private readonly client: WebSocketClient<TPayloadSend, TPayloadReceive>;

  /**
   * Unique name of the Channel.
   */
  public readonly name: string;

  /**
   * Internal `EventEmitter` instance used to distribute received events.
   */
  private readonly emitter: Emitter<ChannelEventMap<TPayloadReceive>> =
    mitt<ChannelEventMap<TPayloadReceive>>();

  /**
   * Token to use for authentication when joining the Channel.
   */
  public token: string | null = null;

  /**
   * Whether the Subscription is currently active.
   */
  public active: boolean;

  /**
   * Reference to an ongoing join attempt.
   */
  public joining: Promise<Channel<TPayloadSend, TPayloadReceive>> | null = null;

  constructor(config: ChannelConfig<TPayloadSend, TPayloadReceive>) {
    this.client = config.client;

    this.name = config.name;
    this.token = config.token ?? null;

    this.active = false;
    this.joining = null;
  }

  /**
   * Join the Channel.
   *
   * @returns Promise resolving the `Channel` once the remote `WebSocketServer`
   * has acknowledged the join request.
   *
   * @throws `NetworkError` if the `WebSocketClient` is not connected.
   * @throws `Error` if an error occurs during the join attempt.
   */
  public readonly join = async (opts?: {
    token?: string | null | undefined;
  }): Promise<Channel<TPayloadSend, TPayloadReceive>> => {
    // If the `Subscription` is already active, return early.
    if (this.active) return this;

    // If a join attempt is already in progress, return the existing Promise.
    if (this.joining) return this.joining;

    const token = opts?.token ?? this.token ?? null;

    if (this.client.state === 'disconnected')
      await this.client.connect({ scope: [this.name], token });

    // Create a new Promise resolving the `Channel` once the `WebSocketServer`
    // has acknowledged the join request.
    this.joining = new Promise<Channel<TPayloadSend, TPayloadReceive>>(
      (resolve, reject) => {
        this.client.send(
          new JoinRequestMessage({
            channel: this.name,
            token,
          }),
        );

        const timeout = setTimeout(() => {
          this.client.off('internal:message', listener);

          const err = new NetworkError(
            `Attempt to join channel \`${this.name}\` timed out after 1000ms.`,
          );

          this.active = false;
          this.joining = null;

          reject(err);
        }, 1000);

        // Handle the received `JoinResponseMessage`.
        const listener = (received: SerializedServerMessage<TPayloadReceive>) => {
          if (received.type !== 'join:res' || received.channel !== this.name) return;

          clearTimeout(timeout);
          this.client.off('internal:message', listener);

          // If the remote `WebSocketServer` rejected the join request, reject
          // the promise.
          if (received.error)
            return reject(deserializeError(received.error, KNOWN_ERRORS));

          // Mark the `Channel` as active.
          this.active = true;
          this.joining = null;

          resolve(this);
        };

        this.client.on('internal:message', listener);
      },
    );

    return this.joining;
  };

  /**
   * Leave the `Channel`.
   *
   * @returns Promise resolving the `Channel`.
   */
  public readonly leave = async (): Promise<Channel<TPayloadSend, TPayloadReceive>> => {
    // If the `Channel` is not active, return.
    if (!this.active) return this;

    this.client.send(new LeaveMessage({ channel: this.name }));
    this.active = false;

    return this;
  };

  /**
   * Send a Message to the `Channel`.
   *
   * @param payload Payload to send to the `Channel`.
   *
   * @returns Message that was sent.
   *
   * @throws `NetworkError` if the `WebSocketClient` is not connected.
   */
  public readonly send = (payload: TPayloadSend): Message => {
    const msg = new ClientEnvelopeMessage({
      channel: this.name,
      payload,
    });

    this.client.send(msg);

    return msg;
  };

  /**
   * Register a new event listener with the internal `EventEmitter`.
   *
   * @param event Event to listen to.
   * @param listener Listener to add.
   *
   * @returns `this` to allow chaining.
   */
  public on = <K extends keyof ChannelEventMap<TPayloadReceive>>(
    event: K,
    listener: Listener<ChannelEventMap<TPayloadReceive>, K>,
  ) => {
    this.emitter.on(event, listener);
    return this;
  };

  /**
   * Remove an event listener from the internal `EventEmitter`.
   *
   * @param event Event to remove the listener from.
   * @param listener Reference to the listener to remove.
   *
   * @returns `this` to allow chaining.
   */
  public off = <K extends keyof ChannelEventMap<TPayloadReceive>>(
    event: K,
    listener: Listener<ChannelEventMap<TPayloadReceive>, K>,
  ) => {
    this.emitter.off(event, listener);

    return this;
  };

  /**
   * Emit an event through the internal `EventEmitter`.
   *
   * @param event Event to emit.
   * @param payload Payload to pass to the listener.
   */
  public emit = <K extends keyof ChannelEventMap<TPayloadReceive>>(
    event: K,
    payload: ChannelEventMap<TPayloadReceive>[K],
  ) => {
    this.emitter.emit(event, payload);
  };
}
