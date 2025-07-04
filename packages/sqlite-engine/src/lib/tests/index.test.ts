import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import {
  EventEmitter,
  type EventMap,
  IndexCompleteEvent,
  Selector,
} from '@sqlite-engine/sdk';
import { sleep } from 'bun';
import { Index } from '@/lib/index';
import { ARTIFICIAL_DELAY, MockStorage } from '../../tests/lib/utils.ts';

describe('index.index()', () => {
  test('index the configured storage instance', async () => {
    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();
    const storage = new MockStorage(new MemoryStorage({ driver, events }));

    const index = new Index({
      storage,
      events,
    });

    const log: Array<IndexCompleteEvent> = [];
    events.on(IndexCompleteEvent.type, (event) => log.push(event));

    await index.start();

    await sleep(ARTIFICIAL_DELAY);

    expect(storage.invocations.get.shift()).toEqual([
      expect.any(Selector),
      { trace: expect.any(String) },
    ]);

    expect(storage.invocations.create.shift()).toEqual([
      expect.any(Selector),
      {
        trace: expect.any(String),
        contents: expect.any(Uint8Array),
      },
    ]);

    expect(storage.invocations.list.shift()).toEqual([
      { parent: null, trace: expect.any(String) },
    ]);

    expect(storage.invocations.list.shift()).toEqual([
      { parent: expect.any(Selector), trace: expect.any(String) },
    ]);

    expect(log.shift()).toBeInstanceOf(IndexCompleteEvent);

    // Test --------------------------------------------------------------------

    const trace = crypto.randomUUID();

    // 1. Index the configured `Storage` instance.
    await index.index({ trace });

    // Assert that `storage.list` was invoked for all top-level Resources.
    expect(storage.invocations.list.shift()).toEqual([
      { parent: null, trace: expect.any(String) },
    ]);

    // Assert that `storage.list` was invoked for all child Resources.
    expect(storage.invocations.list.shift()).toEqual([
      {
        parent: expect.any(Selector),
        trace: expect.any(String),
      },
    ]);

    // Assert that an `IndexCompleteEvent` event was emitted.
    expect(log.shift()).toBeInstanceOf(IndexCompleteEvent);

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(storage.totalInvocations).toBe(0);
    expect(log.length).toBe(0);
  });
});
