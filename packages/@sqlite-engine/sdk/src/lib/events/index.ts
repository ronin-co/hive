import { EventEmitter as NativeEventEmitter } from 'node:events';
import type { EngineEventMap, EngineEventType } from '@/lib/events/lib/engine';
import type { ErrorEventMap, ErrorEventType } from '@/lib/events/lib/error';
import type { IndexEventMap, IndexEventType } from '@/lib/events/lib/index';
import type { ResourceEventMap, ResourceEventType } from '@/lib/events/lib/resource';
import type { StorageEventMap, StorageEventType } from '@/lib/events/lib/storage';

export * from '@/lib/events/lib/base';
export * from '@/lib/events/lib/engine';
export * from '@/lib/events/lib/error';
export * from '@/lib/events/lib/index';
export * from '@/lib/events/lib/resource';
export * from '@/lib/events/lib/storage';

export type EventType =
  | EngineEventType
  | ErrorEventType
  | IndexEventType
  | ResourceEventType
  | StorageEventType;

export interface EventMap
  extends EngineEventMap,
    ErrorEventMap,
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
