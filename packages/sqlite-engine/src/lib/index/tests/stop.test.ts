import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import {
  DatabaseDescriptor,
  EventEmitter,
  type EventMap,
  INDEX_DB_NAME,
  IndexStopEvent,
} from '@sqlite-engine/sdk';
import { sleep } from 'bun';
import { Index } from 'sqlite-engine';
import { ARTIFICAL_DELAY, MockStorage } from '~/tests/utils';

describe('index.stop()', () => {
  test('stop the index instance', async () => {
    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();
    const storage = new MockStorage(new MemoryStorage({ driver, events }));

    const index = new Index({
      storage,
      events,
    });

    const log = new Array<IndexStopEvent>();
    events.on(IndexStopEvent.type, (event) => log.push(event));

    await index.start();

    await sleep(ARTIFICAL_DELAY);

    expect(storage.invocations.get.shift()).toEqual([
      expect.any(DatabaseDescriptor),
      { trace: expect.any(String) },
    ]);

    expect(storage.invocations.create.shift()).toEqual([
      expect.any(DatabaseDescriptor),
      expect.any(Uint8Array),
      { trace: expect.any(String) },
    ]);

    expect(storage.invocations.list.shift()).toEqual([
      { type: 'database' },
      { trace: expect.any(String) },
    ]);

    expect(storage.invocations.list.shift()).toEqual([
      { type: 'snapshot', database: { id: INDEX_DB_NAME } },
      { trace: expect.any(String) },
    ]);

    expect(storage.invocations.list.shift()).toEqual([
      { type: 'branch', database: { id: INDEX_DB_NAME } },
      { trace: expect.any(String) },
    ]);

    // Test --------------------------------------------------------------------

    const trace = crypto.randomUUID();

    // 1. Stop the `Index` instance.
    const stopped = await index.stop({ trace });

    // Assert that `index.stop` returns the `Index` instance.
    expect(stopped).toBe(index);

    // Assert that `storage.free` was invoked for the Index database.
    expect(storage.invocations.free.shift()).toEqual([
      expect.any(DatabaseDescriptor),
      { trace },
    ]);

    // Assert that an `IndexStopEvent` event was emitted.
    expect(log.shift()).toBeInstanceOf(IndexStopEvent);

    await sleep(ARTIFICAL_DELAY);

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(storage.totalInvocations).toBe(0);
    expect(log.length).toBe(0);
  });
});
