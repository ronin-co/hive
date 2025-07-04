import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import {
  EventEmitter,
  type EventMap,
  INDEX_DB_NAME,
  IndexStartEvent,
  Selector,
  SQLITE_FIXTURE,
} from '@sqlite-engine/sdk';
import { sleep } from 'bun';
import { Index } from '@/lib/index';
import { ARTIFICIAL_DELAY, MockStorage } from '../../tests/lib/utils.ts';

describe('index.start()', () => {
  test('start the index instance (without previous state)', async () => {
    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();
    const storage = new MockStorage(new MemoryStorage({ driver, events }));

    const index = new Index({
      storage,
      events,
    });

    const log: Array<IndexStartEvent> = [];
    events.on(IndexStartEvent.type, (event) => log.push(event));

    // Test --------------------------------------------------------------------

    const trace = crypto.randomUUID();

    // 1. Start the `Index` instance.
    const started = await index.start({ trace });

    // Assert that `index.start` returns the `Index` instance.
    expect(started).toBe(index);

    // Assert that `storage.get` was invoked for the Index database.
    expect(storage.invocations.get.shift()).toEqual([expect.any(Selector), { trace }]);

    // Assert that `storage.create` was invoked for the Index database.
    expect(storage.invocations.create.shift()).toEqual([
      expect.any(Selector),
      {
        trace: expect.any(String),
        contents: expect.any(Uint8Array),
      },
    ]);

    // Assert that an `IndexStartEvent` event was emitted.
    expect(log.shift()).toBeInstanceOf(IndexStartEvent);

    await sleep(ARTIFICIAL_DELAY);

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

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(storage.totalInvocations).toBe(0);
    expect(log.length).toBe(0);
  });

  test('start the index instance (with previous state)', async () => {
    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();
    const storage = new MockStorage(new MemoryStorage({ driver, events }));

    const index = new Index({
      storage,
      events,
    });

    const log: Array<IndexStartEvent> = [];
    events.on(IndexStartEvent.type, (event) => log.push(event));

    const selector = new Selector({ type: 'database', id: INDEX_DB_NAME });

    await storage.create(selector, {
      trace: expect.any(String),
      contents: SQLITE_FIXTURE,
    });

    await storage.query(selector, {
      statements: [
        'CREATE TABLE IF NOT EXISTS resources (key TEXT PRIMARY KEY, id TEXT, type TEXT, parent TEXT);',
      ],
      transaction: 'DEFERRED',
      raw: false,
    });

    expect(storage.invocations.create.shift()).toBeDefined();

    expect(storage.invocations.query.shift()).toEqual([
      expect.any(Selector),
      {
        statements: [
          'CREATE TABLE IF NOT EXISTS resources (key TEXT PRIMARY KEY, id TEXT, type TEXT, parent TEXT);',
        ],
        transaction: 'DEFERRED',
        raw: false,
      },
    ]);

    // Test --------------------------------------------------------------------

    const trace = crypto.randomUUID();

    // 1. Start the `Index` instance.
    const started = await index.start({ trace });

    // Assert that `index.start` returns the `Index` instance.
    expect(started).toBe(index);

    // Assert that `storage.get` was invoked for the Index database.
    expect(storage.invocations.get.shift()).toEqual([expect.any(Selector), { trace }]);

    // Assert that an `IndexStartEvent` event was emitted.
    expect(log.shift()).toBeInstanceOf(IndexStartEvent);

    await sleep(ARTIFICIAL_DELAY);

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

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(storage.totalInvocations).toBe(0);
    expect(log.length).toBe(0);
  });
});
