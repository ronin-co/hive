import { EventEmitter as NativeEventEmitter } from 'node:events';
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

export class EventEmitter<
  // biome-ignore lint/suspicious/noExplicitAny: Required by `EventEmitter`.
  T extends { [K in keyof T]: (...args: Array<any>) => unknown },
> {
  /**
   * Internal `EventEmitter` instance.
   */
  public readonly emitter: NativeEventEmitter = new NativeEventEmitter();

  /**
   * Register a new event listener.
   *
   * @param event Name of the event to listen for.
   * @param listener Function to call when the event is emitted.
   *
   * @returns `this` to allow chaining.
   */
  public readonly on = <K extends keyof T>(event: K, listener: T[K]) => {
    this.emitter.on(event as string, listener);

    return this;
  };

  /**
   * Remove an event listener.
   *
   * @param event Name of the event to remove the listener from.
   * @param listener Function to remove from the event.
   *
   * @returns `this` to allow chaining.
   */
  public readonly off = <K extends keyof T>(event: K, listener: T[K]) => {
    this.emitter.off(event as string, listener);

    return this;
  };

  /**
   * Emit an event.
   *
   * @param event Name of the event to emit.
   * @param ...args Arguments to pass to the event listener.
   *
   * @returns void
   */
  public readonly emit = <K extends keyof T>(
    event: K,
    ...args: Parameters<T[K]>
  ): void => {
    this.emitter.emit(event as string, ...args);
  };
}
