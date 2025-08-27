import type { Listener } from '@hive/sdk/events';
import mitt, { type Emitter } from 'mitt';
import type { Message } from '@/message';
import type { Client } from '@/server/lib/client';
import { ServerEnvelopeMessage } from '@/server/lib/messages';

export type ChannelConfig = {
  /**
   * Unique name of the Channel.
   */
  name: string;
};

export interface ChannelEventMap<TSendPayload, TReceivePayload>
  extends Record<string, unknown> {
  /**
   * Emitted when a Message is received in the Channel.
   *
   * @param client `Client` instance that sent the Message.
   * @param payload Payload of the Message that was received.
   */
  message: {
    client: Client<TSendPayload, TReceivePayload>;
    payload: TReceivePayload;
  };

  [key: symbol]: unknown;
}

/**
 * A `Channel` represents a stream of messages from a specific `WebSocketServer`
 * to all `Client` instances subscribed to it.
 */
export class Channel<TSendPayload = unknown, TReceivePayload = unknown> {
  /**
   * Unique name of the Channel.
   */
  public readonly name: string;

  /**
   * Internal `EventEmitter` instance used to distribute received events.
   */
  private readonly emitter: Emitter<ChannelEventMap<TSendPayload, TReceivePayload>> =
    mitt<ChannelEventMap<TSendPayload, TReceivePayload>>();

  /**
   * Set containing references to all `Client` instances currently subscribed
   * to the Channel.
   */
  public readonly clients = new Set<Client<TSendPayload, TReceivePayload>>();

  constructor(config: ChannelConfig) {
    this.name = config.name;
  }

  /**
   * Send a message to all `Client` instances subscribed to the Channel.
   *
   * @param payload Payload to send to the `Client` instances.
   *
   * @returns Message that was sent.
   */
  public readonly send = (payload: TSendPayload): Message => {
    const msg = new ServerEnvelopeMessage({
      channel: this.name,
      payload,
    });

    for (const client of this.clients) client.send(msg);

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
  public readonly on = <K extends keyof ChannelEventMap<TSendPayload, TReceivePayload>>(
    event: K,
    listener: Listener<ChannelEventMap<TSendPayload, TReceivePayload>, K>,
  ) => {
    this.emitter.on(event, listener);
    return this;
  };

  /**
   * Remove an event listener from the internal `EventEmitter`.
   *
   * @param event Event to remove the listener from.
   * @param listener Listener to remove.
   *
   * @returns `this` to allow chaining.
   */
  public readonly off = <K extends keyof ChannelEventMap<TSendPayload, TReceivePayload>>(
    event: K,
    listener: Listener<ChannelEventMap<TSendPayload, TReceivePayload>, K>,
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
  public readonly emit = <K extends keyof ChannelEventMap<TSendPayload, TReceivePayload>>(
    event: K,
    payload: ChannelEventMap<TSendPayload, TReceivePayload>[K],
  ) => {
    this.emitter.emit(event, payload);
  };
}
