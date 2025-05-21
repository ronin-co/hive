import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import {
  BranchDescriptor,
  DatabaseDescriptor,
  SnapshotDescriptor,
  StorageFreeEvent,
} from '@sqlite-engine/sdk';
import { Engine } from 'sqlite-engine';
import { MockStorage } from '~/tests/utils';

describe('engine.free()', () => {
  test('free a database', async () => {
    const driver = new BunDriver();

    const engine = new Engine({
      storage: ({ events }) => new MockStorage(new MemoryStorage({ driver, events })),
    });

    const storage = engine.storage as MockStorage;

    const events = new Array<StorageFreeEvent>();
    engine.events.on(StorageFreeEvent.type, (event) => events.push(event));

    expect(storage.invocations.start.shift()).toEqual([{ trace: expect.any(String) }]);

    const db = await engine.create({
      type: 'database',
      id: crypto.randomUUID(),
    });

    expect(storage.invocations.create.shift()).toEqual([
      expect.any(DatabaseDescriptor),
      expect.any(Uint8Array),
      { trace: expect.any(String) },
    ]);

    // Test --------------------------------------------------------------------

    const trace = crypto.randomUUID();

    // 1. Assert that freeing the Database resolves.
    expect(
      engine.free({ type: 'database', id: db.id }, { trace }),
    ).resolves.toBeUndefined();

    // Assert that `storage.free` was invoked.
    expect(storage.invocations.free.shift()).toEqual([
      expect.any(DatabaseDescriptor),
      { trace },
    ]);

    // Assert that a `StorageFreeEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(StorageFreeEvent);

    // 2. Assert that freeing the Database again also resolves.
    expect(
      engine.free({ type: 'database', id: db.id }, { trace }),
    ).resolves.toBeUndefined();

    // Assert that `storage.free` was invoked.
    expect(storage.invocations.free.shift()).toEqual([
      expect.any(DatabaseDescriptor),
      { trace },
    ]);

    // Assert that a `StorageFreeEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(StorageFreeEvent);

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(storage.totalInvocations).toBe(0);
    expect(events.length).toBe(0);
  });

  test('free a snapshot', async () => {
    const driver = new BunDriver();

    const engine = new Engine({
      storage: ({ events }) => new MockStorage(new MemoryStorage({ driver, events })),
    });

    const storage = engine.storage as MockStorage;

    const events = new Array<StorageFreeEvent>();
    engine.events.on(StorageFreeEvent.type, (event) => events.push(event));

    expect(storage.invocations.start.shift()).toEqual([{ trace: expect.any(String) }]);

    const db = await engine.create({
      type: 'database',
      id: crypto.randomUUID(),
    });

    expect(storage.invocations.create.shift()).toEqual([
      expect.any(DatabaseDescriptor),
      expect.any(Uint8Array),
      { trace: expect.any(String) },
    ]);

    const snapshot = await engine.create({
      type: 'snapshot',
      id: crypto.randomUUID(),
      database: {
        id: db.id,
      },
    });

    expect(storage.invocations.create.shift()).toEqual([
      expect.any(SnapshotDescriptor),
      expect.any(Uint8Array),
      { trace: expect.any(String) },
    ]);

    // Test --------------------------------------------------------------------

    const trace = crypto.randomUUID();

    // 1. Assert that freeing the Snapshot resolves.
    expect(
      engine.free(
        { type: 'snapshot', id: snapshot.id, database: { id: db.id } },
        { trace },
      ),
    ).resolves.toBeUndefined();

    // Assert that `storage.free` was invoked.
    expect(storage.invocations.free.shift()).toEqual([
      expect.any(SnapshotDescriptor),
      { trace },
    ]);

    // Assert that a `StorageFreeEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(StorageFreeEvent);

    // 2. Assert that freeing the Snapshot again also resolves.
    expect(
      engine.free(
        { type: 'snapshot', id: snapshot.id, database: { id: db.id } },
        { trace },
      ),
    ).resolves.toBeUndefined();

    // Assert that `storage.free` was invoked.
    expect(storage.invocations.free.shift()).toEqual([
      expect.any(SnapshotDescriptor),
      { trace },
    ]);

    // Assert that a `StorageFreeEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(StorageFreeEvent);

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(storage.totalInvocations).toBe(0);
    expect(events.length).toBe(0);
  });

  test('free a branch', async () => {
    const driver = new BunDriver();

    const engine = new Engine({
      storage: ({ events }) => new MockStorage(new MemoryStorage({ driver, events })),
    });

    const storage = engine.storage as MockStorage;

    const events = new Array<StorageFreeEvent>();
    engine.events.on(StorageFreeEvent.type, (event) => events.push(event));

    expect(storage.invocations.start.shift()).toEqual([{ trace: expect.any(String) }]);

    const db = await engine.create({
      type: 'database',
      id: crypto.randomUUID(),
    });

    expect(storage.invocations.create.shift()).toEqual([
      expect.any(DatabaseDescriptor),
      expect.any(Uint8Array),
      { trace: expect.any(String) },
    ]);

    const branch = await engine.create({
      type: 'branch',
      id: crypto.randomUUID(),
      database: {
        id: db.id,
      },
    });

    expect(storage.invocations.create.shift()).toEqual([
      expect.any(BranchDescriptor),
      expect.any(Uint8Array),
      { trace: expect.any(String) },
    ]);

    // Test --------------------------------------------------------------------

    const trace = crypto.randomUUID();

    // 1. Assert that freeing the Branch resolves.
    expect(
      engine.free({ type: 'branch', id: branch.id, database: { id: db.id } }, { trace }),
    ).resolves.toBeUndefined();

    // Assert that `storage.free` was invoked.
    expect(storage.invocations.free.shift()).toEqual([
      expect.any(BranchDescriptor),
      { trace },
    ]);

    // Assert that a `StorageFreeEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(StorageFreeEvent);

    // 2. Assert that freeing the Branch again also resolves.
    expect(
      engine.free({ type: 'branch', id: branch.id, database: { id: db.id } }, { trace }),
    ).resolves.toBeUndefined();

    // Assert that `storage.free` was invoked.
    expect(storage.invocations.free.shift()).toEqual([
      expect.any(BranchDescriptor),
      { trace },
    ]);

    // Assert that a `StorageFreeEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(StorageFreeEvent);

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(storage.totalInvocations).toBe(0);
    expect(events.length).toBe(0);
  });
});
