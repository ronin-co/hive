import { describe, expect, test } from 'bun:test';
import { Index } from '@/lib/index';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import {
  EventEmitter,
  type EventMap,
  IndexUpdateEvent,
  SQLITE_FIXTURE,
  Selector,
} from '@sqlite-engine/sdk';
import { sleep } from 'bun';
import { ARTIFICIAL_DELAY, MockStorage } from '../../tests/lib/utils.ts';

describe('index', () => {
  test('update index according to changes in the configured `Storage` instance', async () => {
    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();
    const storage = new MockStorage(new MemoryStorage({ driver, events }));

    const index = new Index({
      storage,
      events,
    });

    const log = new Array<IndexUpdateEvent>();
    events.on(IndexUpdateEvent.type, (event) => log.push(event));

    await index.start();

    await sleep(ARTIFICIAL_DELAY);

    expect(storage.invocations.get.shift()).toEqual([
      expect.any(Selector),
      { trace: expect.any(String) },
    ]);

    expect(storage.invocations.create.shift()).toEqual([
      expect.any(Selector),
      expect.any(Uint8Array),
      { trace: expect.any(String) },
    ]);

    expect(storage.invocations.list.shift()).toEqual([
      { parent: null, trace: expect.any(String) },
    ]);

    expect(storage.invocations.list.shift()).toEqual([
      { parent: expect.any(Selector), trace: expect.any(String) },
    ]);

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

    // 2. Create a new Database.
    await storage.create(
      new Selector({ type: 'database', id: 'my-database' }),
      SQLITE_FIXTURE,
    );

    // Assert that `storage.create` was invoked for the Database.
    expect(storage.invocations.create.shift()).toEqual([
      expect.any(Selector),
      expect.any(Uint8Array),
    ]);

    // Assert that an `IndexUpdateEvent` event was emitted for the Database.
    expect(log.shift()).toBeInstanceOf(IndexUpdateEvent);

    // 3. Create a new Snapshot for the new Database.
    await storage.create(
      new Selector({
        type: 'snapshot',
        id: 'my-snapshot',
        parent: { type: 'database', id: 'my-database' },
      }),
      SQLITE_FIXTURE,
    );

    // Assert that `storage.create` was invoked for the Snapshot.
    expect(storage.invocations.create.shift()).toEqual([
      expect.any(Selector),
      expect.any(Uint8Array),
    ]);

    // Assert that an `IndexUpdateEvent` event was emitted for the Snapshot.
    expect(log.shift()).toBeInstanceOf(IndexUpdateEvent);

    // 4. Create a new Branch for the new Database.
    await storage.create(
      new Selector({
        type: 'branch',
        id: 'my-branch',
        parent: { type: 'database', id: 'my-database' },
      }),
      SQLITE_FIXTURE,
    );

    // Assert that `storage.create` was invoked for the Branch.
    expect(storage.invocations.create.shift()).toEqual([
      expect.any(Selector),
      expect.any(Uint8Array),
    ]);

    // Assert that an `IndexUpdateEvent` event was emitted for the Branch.
    expect(log.shift()).toBeInstanceOf(IndexUpdateEvent);

    // 5. Delete the Branch.
    await storage.delete(
      new Selector({
        type: 'branch',
        id: 'my-branch',
        parent: { type: 'database', id: 'my-database' },
      }),
    );

    // Assert that `storage.delete` was invoked for the Branch.
    expect(storage.invocations.delete.shift()).toEqual([expect.any(Selector)]);

    // Assert that an `IndexUpdateEvent` event was emitted for the Branch.
    expect(log.shift()).toBeInstanceOf(IndexUpdateEvent);

    // 6. Delete the Snapshot.
    await storage.delete(
      new Selector({
        type: 'snapshot',
        id: 'my-snapshot',
        parent: { type: 'database', id: 'my-database' },
      }),
    );

    // Assert that `storage.delete` was invoked for the Snapshot.
    expect(storage.invocations.delete.shift()).toEqual([expect.any(Selector)]);

    // Assert that an `IndexUpdateEvent` event was emitted for the Snapshot.
    expect(log.shift()).toBeInstanceOf(IndexUpdateEvent);

    // 7. Delete the Database.
    await storage.delete(
      new Selector({
        type: 'database',
        id: 'my-database',
      }),
    );

    // Assert that `storage.delete` was invoked for the Database.
    expect(storage.invocations.delete.shift()).toEqual([expect.any(Selector)]);

    // Assert that an `IndexUpdateEvent` event was emitted for the Database.
    expect(log.shift()).toBeInstanceOf(IndexUpdateEvent);

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(storage.totalInvocations).toBe(0);
    expect(log.length).toBe(0);
  });
});
