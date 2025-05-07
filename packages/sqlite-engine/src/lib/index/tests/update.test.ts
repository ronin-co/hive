import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import {
  BranchDescriptor,
  DatabaseDescriptor,
  EventEmitter,
  type EventMap,
  INDEX_DB_NAME,
  IndexUpdateEvent,
  SQLITE_FIXTURE,
  SnapshotDescriptor,
} from '@sqlite-engine/sdk';
import { sleep } from 'bun';
import { Index } from 'sqlite-engine';
import { ARTIFICAL_DELAY, MockStorage } from '~/tests/utils';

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

    // 2. Create a new Database.
    await storage.create(
      new DatabaseDescriptor({
        id: 'my-database',
      }),
      SQLITE_FIXTURE,
    );

    // Assert that `storage.create` was invoked for the Database.
    expect(storage.invocations.create.shift()).toEqual([
      expect.any(DatabaseDescriptor),
      expect.any(Uint8Array),
    ]);

    // Assert that an `IndexUpdateEvent` event was emitted for the Database.
    expect(log.shift()).toBeInstanceOf(IndexUpdateEvent);

    // 3. Create a new Snapshot for the new Database.
    await storage.create(
      new SnapshotDescriptor({
        id: 'my-snapshot',
        database: { id: 'my-database' },
      }),
      SQLITE_FIXTURE,
    );

    // Assert that `storage.create` was invoked for the Snapshot.
    expect(storage.invocations.create.shift()).toEqual([
      expect.any(SnapshotDescriptor),
      expect.any(Uint8Array),
    ]);

    // Assert that an `IndexUpdateEvent` event was emitted for the Snapshot.
    expect(log.shift()).toBeInstanceOf(IndexUpdateEvent);

    // 4. Create a new Branch for the new Database.
    await storage.create(
      new BranchDescriptor({
        id: 'my-branch',
        database: { id: 'my-database' },
      }),
      SQLITE_FIXTURE,
    );

    // Assert that `storage.create` was invoked for the Branch.
    expect(storage.invocations.create.shift()).toEqual([
      expect.any(BranchDescriptor),
      expect.any(Uint8Array),
    ]);

    // Assert that an `IndexUpdateEvent` event was emitted for the Branch.
    expect(log.shift()).toBeInstanceOf(IndexUpdateEvent);

    // 5. Delete the Branch.
    await storage.delete(
      new BranchDescriptor({
        id: 'my-branch',
        database: { id: 'my-database' },
      }),
    );

    // Assert that `storage.delete` was invoked for the Branch.
    expect(storage.invocations.delete.shift()).toEqual([expect.any(BranchDescriptor)]);

    // Assert that an `IndexUpdateEvent` event was emitted for the Branch.
    expect(log.shift()).toBeInstanceOf(IndexUpdateEvent);

    // 6. Delete the Snapshot.
    await storage.delete(
      new SnapshotDescriptor({
        id: 'my-snapshot',
        database: { id: 'my-database' },
      }),
    );

    // Assert that `storage.delete` was invoked for the Snapshot.
    expect(storage.invocations.delete.shift()).toEqual([expect.any(SnapshotDescriptor)]);

    // Assert that an `IndexUpdateEvent` event was emitted for the Snapshot.
    expect(log.shift()).toBeInstanceOf(IndexUpdateEvent);

    // 7. Delete the Database.
    await storage.delete(
      new DatabaseDescriptor({
        id: 'my-database',
      }),
    );

    // Assert that `storage.delete` was invoked for the Database.
    expect(storage.invocations.delete.shift()).toEqual([expect.any(DatabaseDescriptor)]);

    // Assert that an `IndexUpdateEvent` event was emitted for the Database.
    expect(log.shift()).toBeInstanceOf(IndexUpdateEvent);

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(storage.totalInvocations).toBe(0);
    expect(log.length).toBe(0);
  });
});
