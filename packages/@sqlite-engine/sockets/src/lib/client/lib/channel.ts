import { EventEmitter } from 'node:events';
import type { WebSocketClient } from '@/lib/client';
import {
  ClientEnvelopeMessage,
  JoinRequestMessage,
  LeaveMessage,
} from '@/lib/client/lib/messages';
import type { Message } from '@/lib/message';
import type { SerializedServerMessage } from '@/lib/server/lib/messages';
import {
  type Credentials,
  ENGINE_ERRORS,
  NetworkError,
  deserializeError,
} from '@sqlite-engine/sdk';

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
   * Credentials to use for authentication when joining the Channel.
   */
  credentials?: Credentials | null | undefined;
}

export interface ChannelEventMap<TPayloadReceive> {
  /**
   * Emitted when a Message is received in the Channel.
   *
   * @param payload Payload of the Message that was received.
   */
  message: [TPayloadReceive];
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
  private readonly emitter = new EventEmitter();

  /**
   * Credentials to use for authenticating the `Subscription`.
   */
  public credentials: Credentials | null = null;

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
    this.credentials = config.credentials ?? null;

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
  public readonly join = async (): Promise<Channel<TPayloadSend, TPayloadReceive>> => {
    if (this.client.state !== 'connected')
      throw new NetworkError(
        '`WebSocketClient` is not in a `connected` state, unable to subscribe to channel.',
      );

    // If the `Subscription` is already active, return early.
    if (this.active) return this;

    // If a join attempt is already in progress, return the existing Promise.
    if (this.joining) return this.joining;

    const credentials = this.credentials ? await this.credentials.serialize() : null;

    // Create a new Promise resolving the `Channel` once the `WebSocketServer`
    // has acknowledged the join request.
    this.joining = new Promise<Channel<TPayloadSend, TPayloadReceive>>(
      (resolve, reject) => {
        this.client.send(
          new JoinRequestMessage({
            channel: this.name,
            credentials,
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
            return reject(deserializeError(received.error, ENGINE_ERRORS));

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
  // biome-ignore lint/suspicious/useAwait: Convenience.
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
    listener: (
      ...args: ChannelEventMap<TPayloadReceive>[K]
    ) => unknown | Promise<unknown>,
  ) => {
    this.emitter.on(event, listener);
    return this;
  };

  /**
   * Remove an event listener from the internal `EventEmitter`.
   *
   * @param event Event to remove the listener from.
   * @param ...args Arguments to pass to the listener.
   *
   * @returns `this` to allow chaining.
   */
  public off = <K extends keyof ChannelEventMap<TPayloadReceive>>(
    event: K,
    listener: (
      ...args: ChannelEventMap<TPayloadReceive>[K]
    ) => unknown | Promise<unknown>,
  ) => {
    this.emitter.off(event, listener);
    return this;
  };

  /**
   * Emit an event through the internal `EventEmitter`.
   *
   * @param event Event to emit.
   * @param ...args Arguments to pass to the listener.
   */
  public emit = <K extends keyof ChannelEventMap<TPayloadReceive>>(
    event: K,
    ...args: ChannelEventMap<TPayloadReceive>[K]
  ) => {
    this.emitter.emit(event, ...args);
  };
}
