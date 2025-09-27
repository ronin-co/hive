import { deserializeError, KNOWN_ERRORS, NetworkError } from '@hive/sdk/errors';
import type { Listener } from '@hive/sdk/events';
import mitt, { type Emitter } from 'mitt';
import type { WebSocketClient } from '@/client';
import {
  ClientEnvelopeMessage,
  JoinRequestMessage,
  LeaveRequestMessage,
} from '@/client/lib/messages';
import type { Message } from '@/message';
import {
  JoinResponseMessage,
  LeaveResponseMessage,
  type SerializedServerMessage,
} from '@/server/lib/messages';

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
   * Reference to the Promise returned when invoking `join`.
   * Used to deduplicate join attempts.
   */
  public joining: Promise<Channel<TPayloadSend, TPayloadReceive>> | null = null;

  /**
   * Reference to the Promise returned when invoking `leave`.
   * Used to deduplicate leave attempts.
   */
  public leaving: Promise<Channel<TPayloadSend, TPayloadReceive>> | null = null;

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
    // If the channel is already joined, return early.
    if (this.active) return this;

    // If a join attempt is already in progress, return the existing Promise.
    if (this.joining) return this.joining;

    const token = opts?.token ?? this.token ?? null;

    this.joining = new Promise<Channel<TPayloadSend, TPayloadReceive>>(
      // biome-ignore lint/suspicious/noAsyncPromiseExecutor: Carefully handled.
      async (resolve, reject) => {
        try {
          // Handle to invoke when the join request times out.
          const timeout = setTimeout(() => {
            this.client.off('internal:message', joinResponseListener);

            const err = new NetworkError(
              `Attempt to join channel \`${this.name}\` timed out after 1000ms.`,
            );

            this.active = false;
            this.joining = null;
            reject(err);
          }, 1000);

          // Handle the join response for the channel.
          const joinResponseListener = (
            received: SerializedServerMessage<TPayloadReceive>,
          ) => {
            if (
              received.type !== JoinResponseMessage.type ||
              received.channel !== this.name
            )
              return;

            clearTimeout(timeout);
            this.client.off('internal:message', joinResponseListener);

            // If the remote rejected the join request, reject.
            if (received.error) {
              this.active = false;
              this.joining = null;
              reject(deserializeError(received.error, KNOWN_ERRORS));
              return;
            }

            this.active = true;
            this.joining = null;

            resolve(this);
          };

          this.client.on('internal:message', joinResponseListener);

          await this.client.send(
            new JoinRequestMessage({
              channel: this.name,
              token,
            }),
          );
        } catch (err) {
          this.active = false;
          this.joining = null;
          reject(err);
        }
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
    // If the channel is not joined, return early.
    if (!this.active) return this;

    // If a leave attempt is already in progress, return the existing Promise.
    if (this.leaving) return this.leaving;

    this.leaving = new Promise<Channel<TPayloadSend, TPayloadReceive>>(
      // biome-ignore lint/suspicious/noAsyncPromiseExecutor: Carefully handled.
      async (resolve, reject) => {
        try {
          // Handler to invoke when the leave request times out.
          const timeout = setTimeout(() => {
            this.client.off('internal:message', leaveResponseListener);

            const err = new NetworkError(
              `Attempt to leave channel \`${this.name}\` timed out after 1000ms.`,
            );

            this.leaving = null;
            reject(err);
          }, 1000);

          // Handle the leave response for the channel.
          const leaveResponseListener = (
            received: SerializedServerMessage<TPayloadReceive>,
          ) => {
            if (
              received.type !== LeaveResponseMessage.type ||
              received.channel !== this.name
            )
              return;

            clearTimeout(timeout);
            this.client.off('internal:message', leaveResponseListener);

            // If the remote rejected the leave request, reject.
            if (received.error) {
              this.leaving = null;
              reject(deserializeError(received.error, KNOWN_ERRORS));

              return;
            }

            this.active = false;
            this.leaving = null;
            resolve(this);
          };

          this.client.on('internal:message', leaveResponseListener);

          await this.client.send(new LeaveRequestMessage({ channel: this.name }));
        } catch (err) {
          this.leaving = null;
          reject(err);
        }
      },
    );

    return this.leaving;
  };

  /**
   * Send a Message to the `Channel`.
   *
   * @param payload Payload to send to the `Channel`.
   *
   * @returns Promise resolving the message that was sent.
   *
   * @throws `NetworkError` if the `WebSocketClient` is not connected.
   */
  public readonly send = async (payload: TPayloadSend): Promise<Message> => {
    const msg = new ClientEnvelopeMessage({
      channel: this.name,
      payload,
    });

    await this.client.send(msg);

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
