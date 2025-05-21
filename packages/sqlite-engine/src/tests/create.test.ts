import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import {
  Branch,
  BranchDescriptor,
  Database,
  DatabaseDescriptor,
  ResourceExistsError,
  Snapshot,
  SnapshotDescriptor,
  StorageCreateEvent,
} from '@sqlite-engine/sdk';
import { Engine } from 'sqlite-engine';
import { MockStorage } from '~/tests/utils';

describe('engine.create()', () => {
  test('create a database', async () => {
    const driver = new BunDriver();

    const engine = new Engine({
      storage: ({ events }) => new MockStorage(new MemoryStorage({ driver, events })),
    });

    const storage = engine.storage as MockStorage;

    const events = new Array<StorageCreateEvent>();
    engine.events.on(StorageCreateEvent.type, (event) => events.push(event));

    expect(storage.invocations.start.shift()).toEqual([{ trace: expect.any(String) }]);

    // Test --------------------------------------------------------------------

    const trace = crypto.randomUUID();

    // 1. Create a Database.
    const db = await engine.create(
      {
        type: 'database',
        id: crypto.randomUUID(),
      },
      { trace },
    );

    // Assert that `engine.create` returns a `Database` instance.
    expect(db).toBeInstanceOf(Database);

    // Assert that `storage.create` was invoked.
    expect(storage.invocations.create.shift()).toEqual([
      expect.any(DatabaseDescriptor),
      expect.any(Uint8Array),
      { trace },
    ]);

    // Assert that a `StorageCreateEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(StorageCreateEvent);

    // 2. Assert that creating a Database with the same identifier throws a
    // `ResourceExistsError`.
    expect(
      engine.create({
        type: 'database',
        id: db.id,
      }),
    ).rejects.toThrow(ResourceExistsError);

    // Assert that `storage.create` was invoked.
    expect(storage.invocations.create.shift()).toEqual([
      expect.any(DatabaseDescriptor),
      expect.any(Uint8Array),
      { trace: expect.any(String) },
    ]);

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(storage.totalInvocations).toBe(0);
    expect(events.length).toBe(0);
  });

  test('create a snapshot', async () => {
    const driver = new BunDriver();

    const engine = new Engine({
      storage: ({ events }) => new MockStorage(new MemoryStorage({ driver, events })),
    });

    const storage = engine.storage as MockStorage;

    const events = new Array<StorageCreateEvent>();
    engine.events.on(StorageCreateEvent.type, (event) => events.push(event));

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

    expect(events.shift()).toBeInstanceOf(StorageCreateEvent);

    // Test --------------------------------------------------------------------

    const trace = crypto.randomUUID();

    // 1. Create a Snapshot.
    const snapshot = await engine.create(
      {
        type: 'snapshot',
        id: crypto.randomUUID(),
        database: {
          id: db.id,
        },
      },
      { trace },
    );

    // Assert that `engine.create` returns a `Snapshot` instance.
    expect(snapshot).toBeInstanceOf(Snapshot);

    // Assert that `storage.create` was invoked.
    expect(storage.invocations.create.shift()).toEqual([
      expect.any(SnapshotDescriptor),
      expect.any(Uint8Array),
      { trace },
    ]);

    // Assert that a `StorageCreateEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(StorageCreateEvent);

    // 2. Assert that creating a Snapshot with the same identifier throws a
    // `ResourceExistsError`.
    expect(
      engine.create({
        type: 'snapshot',
        id: snapshot.id,
        database: {
          id: db.id,
        },
      }),
    ).rejects.toThrow(ResourceExistsError);

    // Assert that `storage.create` was invoked.
    expect(storage.invocations.create.shift()).toEqual([
      expect.any(SnapshotDescriptor),
      expect.any(Uint8Array),
      { trace: expect.any(String) },
    ]);

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(storage.totalInvocations).toBe(0);
    expect(events.length).toBe(0);
  });

  test('create a branch', async () => {
    const driver = new BunDriver();

    const engine = new Engine({
      storage: ({ events }) => new MockStorage(new MemoryStorage({ driver, events })),
    });

    const storage = engine.storage as MockStorage;

    const events = new Array<StorageCreateEvent>();
    engine.events.on(StorageCreateEvent.type, (event) => events.push(event));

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

    expect(events.shift()).toBeInstanceOf(StorageCreateEvent);

    // Test --------------------------------------------------------------------

    const trace = crypto.randomUUID();

    // 1. Create a Branch.
    const branch = await engine.create(
      {
        type: 'branch',
        id: crypto.randomUUID(),
        database: {
          id: db.id,
        },
      },
      { trace },
    );

    // Assert that `engine.create` returns a `Branch` instance.
    expect(branch).toBeInstanceOf(Branch);

    // Assert that `storage.create` was invoked.
    expect(storage.invocations.create.shift()).toEqual([
      expect.any(BranchDescriptor),
      expect.any(Uint8Array),
      { trace },
    ]);

    // Assert that a `StorageCreateEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(StorageCreateEvent);

    // 2. Assert that creating a Branch with the same identifier throws a
    // `ResourceExistsError`.
    expect(
      engine.create({
        type: 'branch',
        id: branch.id,
        database: {
          id: db.id,
        },
      }),
    ).rejects.toThrow(ResourceExistsError);

    // Assert that `storage.create` was invoked.
    expect(storage.invocations.create.shift()).toEqual([
      expect.any(BranchDescriptor),
      expect.any(Uint8Array),
      { trace: expect.any(String) },
    ]);

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(storage.totalInvocations).toBe(0);
    expect(events.length).toBe(0);
  });
});
