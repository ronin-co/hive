import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import {
  DatabaseDescriptor,
  EventEmitter,
  type EventMap,
  INDEX_DB_NAME,
  IndexCompleteEvent,
} from '@sqlite-engine/sdk';
import { sleep } from 'bun';
import { Index } from 'sqlite-engine';
import { ARTIFICAL_DELAY, MockStorage } from '~/tests/utils';

describe('index.index()', () => {
  test('index the configured storage instance', async () => {
    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();
    const storage = new MockStorage(new MemoryStorage({ driver, events }));

    const index = new Index({
      storage,
      events,
    });

    const log = new Array<IndexCompleteEvent>();
    events.on(IndexCompleteEvent.type, (event) => log.push(event));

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

    expect(log.shift()).toBeInstanceOf(IndexCompleteEvent);

    // Test --------------------------------------------------------------------

    const trace = crypto.randomUUID();

    // 1. Index the configured `Storage` instance.
    await index.index({ trace });

    // Assert that `storage.list` was invoked for all Databases.
    expect(storage.invocations.list.shift()).toEqual([{ type: 'database' }, { trace }]);

    // Assert that `storage.list` was invoked for all Snapshots for the Index database.
    expect(storage.invocations.list.shift()).toEqual([
      {
        type: 'snapshot',
        database: {
          id: INDEX_DB_NAME,
        },
      },
      { trace },
    ]);

    // Assert that `storage.list` was invoked for all Branches for the Index database.
    expect(storage.invocations.list.shift()).toEqual([
      {
        type: 'branch',
        database: {
          id: INDEX_DB_NAME,
        },
      },
      { trace },
    ]);

    // Assert that an `IndexCompleteEvent` event was emitted.
    expect(log.shift()).toBeInstanceOf(IndexCompleteEvent);

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(storage.totalInvocations).toBe(0);
    expect(log.length).toBe(0);
  });
});
