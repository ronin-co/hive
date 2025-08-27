import mitt, { type Emitter } from 'mitt';
import type {
  UnexpectedErrorEventMap,
  UnexpectedErrorEventType,
} from '@/events/lib/error';
import type { IndexEventMap, IndexEventType } from '@/events/lib/index';
import type { HiveEventMap, HiveEventType } from '@/events/lib/instance';
import type { ResourceEventMap, ResourceEventType } from '@/events/lib/resource';
import type { StorageEventMap, StorageEventType } from '@/events/lib/storage';

export * from '@/events/lib/base';
export * from '@/events/lib/error';
export * from '@/events/lib/index';
export * from '@/events/lib/instance';
export * from '@/events/lib/resource';
export * from '@/events/lib/storage';

export type EventType =
  | HiveEventType
  | UnexpectedErrorEventType
  | IndexEventType
  | ResourceEventType
  | StorageEventType;

export interface EventMap
  extends HiveEventMap,
    UnexpectedErrorEventMap,
    IndexEventMap,
    ResourceEventMap,
    StorageEventMap {}

type ListenerFor<T extends Record<string, unknown>, K extends keyof T = keyof T> = {
  bivarianceHack(payload: T[K]): void;
}['bivarianceHack'];

export type Listener<
  T extends Record<string, unknown>,
  K extends keyof T = keyof T,
> = ListenerFor<T, K>;

export class EventEmitter<T extends { [K in keyof T]: unknown }> {
  /**
   * Internal `EventEmitter` instance.
   */
  public readonly emitter: Emitter<T> = mitt<T>();

  /**
   * Register a new event listener.
   *
   * @param event Name of the event to listen for.
   * @param listener Function to call when the event is emitted.
   *
   * @returns `this` to allow chaining.
   */
  public on<K extends keyof T>(event: K, listener: Listener<Pick<T, K>>) {
    this.emitter.on(event, listener);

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
  public off<K extends keyof T>(event: K, listener: Listener<Pick<T, K>>) {
    this.emitter.off(event, listener);

    return this;
  }

  /**
   * Emit an event.
   *
   * @param event Name of the event to emit.
   * @param payload Payload to pass to the event listener.
   *
   * @returns void
   */
  public emit<K extends keyof T>(event: K, payload: T[K]): void {
    this.emitter.emit(event, payload);
  }
}
