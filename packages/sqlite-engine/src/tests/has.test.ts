import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import {
  BranchDescriptor,
  DatabaseDescriptor,
  SnapshotDescriptor,
  StorageHasEvent,
} from '@sqlite-engine/sdk';
import { Engine } from 'sqlite-engine';
import { MockStorage } from '~/tests/utils';

describe('engine.has()', () => {
  test('check if a database exists', async () => {
    const driver = new BunDriver();

    const engine = new Engine({
      storage: ({ events }) => new MockStorage(new MemoryStorage({ driver, events })),
    });

    const storage = engine.storage as MockStorage;

    const events = new Array<StorageHasEvent>();
    engine.events.on(StorageHasEvent.type, (event) => events.push(event));

    expect(storage.invocations.start.shift()).toEqual([{ trace: expect.any(String) }]);

    // Test --------------------------------------------------------------------

    const id = crypto.randomUUID();
    const trace = crypto.randomUUID();

    // 1. Assert that `engine.has` returns `false` for a Database that does
    // not exist.
    expect(
      await engine.has(
        {
          type: 'database',
          id,
        },
        { trace },
      ),
    ).toBe(false);

    // Assert that `storage.has` was invoked.
    expect(storage.invocations.has.shift()).toEqual([
      expect.any(DatabaseDescriptor),
      { trace },
    ]);

    // Assert that a `StorageHasEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(StorageHasEvent);

    // 2. Create the Database.
    await engine.create({
      type: 'database',
      id,
    });

    expect(storage.invocations.create.shift()).toEqual([
      expect.any(DatabaseDescriptor),
      expect.any(Uint8Array),
      { trace: expect.any(String) },
    ]);

    // 3. Assert that `engine.has` returns `true` for the Database.
    expect(
      await engine.has({
        type: 'database',
        id,
      }),
    ).toBe(true);

    // Assert that `storage.has` was invoked.
    expect(storage.invocations.has.shift()).toEqual([
      expect.any(DatabaseDescriptor),
      { trace: expect.any(String) },
    ]);

    // Assert that a `StorageHasEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(StorageHasEvent);

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(storage.totalInvocations).toBe(0);
    expect(events.length).toBe(0);
  });

  test('check if a snapshot exists', async () => {
    const driver = new BunDriver();

    const engine = new Engine({
      storage: ({ events }) => new MockStorage(new MemoryStorage({ driver, events })),
    });

    const storage = engine.storage as MockStorage;

    const events = new Array<StorageHasEvent>();
    engine.events.on(StorageHasEvent.type, (event) => events.push(event));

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

    const id = crypto.randomUUID();
    const trace = crypto.randomUUID();

    // 1. Assert that `engine.has` returns `false` for a Snapshot that does
    // not exist.
    expect(
      await engine.has(
        {
          type: 'snapshot',
          id,
          database: {
            id: db.id,
          },
        },
        { trace },
      ),
    ).toBe(false);

    // Assert that `storage.has` was invoked.
    expect(storage.invocations.has.shift()).toEqual([
      expect.any(SnapshotDescriptor),
      { trace },
    ]);

    // Assert that a `StorageHasEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(StorageHasEvent);

    // 2. Create the Snapshot.
    await engine.create({
      type: 'snapshot',
      id,
      database: {
        id: db.id,
      },
    });

    expect(storage.invocations.create.shift()).toEqual([
      expect.any(SnapshotDescriptor),
      expect.any(Uint8Array),
      { trace: expect.any(String) },
    ]);

    // 3. Assert that `engine.has` returns `true` for the Snapshot.
    expect(
      await engine.has({
        type: 'snapshot',
        id,
        database: {
          id: db.id,
        },
      }),
    ).toBe(true);

    // Assert that `storage.has` was invoked.
    expect(storage.invocations.has.shift()).toEqual([
      expect.any(SnapshotDescriptor),
      { trace: expect.any(String) },
    ]);

    // Assert that a `StorageHasEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(StorageHasEvent);

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(storage.totalInvocations).toBe(0);
    expect(events.length).toBe(0);
  });

  test('check if a branch exists', async () => {
    const driver = new BunDriver();

    const engine = new Engine({
      storage: ({ events }) => new MockStorage(new MemoryStorage({ driver, events })),
    });

    const storage = engine.storage as MockStorage;

    const events = new Array<StorageHasEvent>();
    engine.events.on(StorageHasEvent.type, (event) => events.push(event));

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

    const id = crypto.randomUUID();
    const trace = crypto.randomUUID();

    // 1. Assert that `engine.has` returns `false` for a Branch that does
    // not exist.
    expect(
      await engine.has(
        {
          type: 'branch',
          id,
          database: {
            id: db.id,
          },
        },
        { trace },
      ),
    ).toBe(false);

    // Assert that `storage.has` was invoked.
    expect(storage.invocations.has.shift()).toEqual([
      expect.any(BranchDescriptor),
      { trace },
    ]);

    // Assert that a `StorageHasEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(StorageHasEvent);

    // 2. Create the Branch.
    await engine.create({
      type: 'branch',
      id,
      database: {
        id: db.id,
      },
    });

    expect(storage.invocations.create.shift()).toEqual([
      expect.any(BranchDescriptor),
      expect.any(Uint8Array),
      { trace: expect.any(String) },
    ]);

    // 3. Assert that `engine.has` returns `true` for the Branch.
    expect(
      await engine.has({
        type: 'branch',
        id,
        database: {
          id: db.id,
        },
      }),
    ).toBe(true);

    // Assert that `storage.has` was invoked.
    expect(storage.invocations.has.shift()).toEqual([
      expect.any(BranchDescriptor),
      { trace: expect.any(String) },
    ]);

    // Assert that a `StorageHasEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(StorageHasEvent);

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(storage.totalInvocations).toBe(0);
    expect(events.length).toBe(0);
  });
});
