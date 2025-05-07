import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import {
  Branch,
  BranchDescriptor,
  Database,
  DatabaseDescriptor,
  ResourceNotFoundError,
  Snapshot,
  SnapshotDescriptor,
  StorageGetEvent,
} from '@sqlite-engine/sdk';
import { Engine } from 'sqlite-engine';
import { MockStorage } from '~/tests/utils';

describe('engine.get()', () => {
  test('get a database', async () => {
    const driver = new BunDriver();

    const engine = new Engine({
      storage: ({ events }) => new MockStorage(new MemoryStorage({ driver, events })),
    });

    const storage = engine.storage as MockStorage;

    const events = new Array<StorageGetEvent>();
    engine.events.on(StorageGetEvent.type, (event) => events.push(event));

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

    // 1. Assert that getting a Database that does not exist throws a
    // `ResourceNotFoundError`.
    expect(
      engine.get(
        {
          type: 'database',
          id: crypto.randomUUID(),
        },
        { trace },
      ),
    ).rejects.toThrow(ResourceNotFoundError);

    // Assert that `storage.get` was invoked.
    expect(storage.invocations.get.shift()).toEqual([
      expect.any(DatabaseDescriptor),
      { trace },
    ]);

    // 2. Assert that getting a Database returns a `Database` instance.
    expect(
      engine.get({ type: 'database', id: db.id }, { trace }),
    ).resolves.toBeInstanceOf(Database);

    // Assert that `storage.get` was invoked.
    expect(storage.invocations.get.shift()).toEqual([
      expect.any(DatabaseDescriptor),
      { trace },
    ]);

    // Assert that a `StorageGetEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(StorageGetEvent);

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(storage.totalInvocations).toBe(0);
    expect(events.length).toBe(0);
  });

  test('get a snapshot', async () => {
    const driver = new BunDriver();

    const engine = new Engine({
      storage: ({ events }) => new MockStorage(new MemoryStorage({ driver, events })),
    });

    const storage = engine.storage as MockStorage;

    const events = new Array<StorageGetEvent>();
    engine.events.on(StorageGetEvent.type, (event) => events.push(event));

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

    // 1. Assert that getting a Snapshot that does not exist throws a
    // `ResourceNotFoundError`.
    expect(
      engine.get(
        {
          type: 'snapshot',
          id: crypto.randomUUID(),
          database: {
            id: db.id,
          },
        },
        { trace },
      ),
    ).rejects.toThrow(ResourceNotFoundError);

    // Assert that `storage.get` was invoked.
    expect(storage.invocations.get.shift()).toEqual([
      expect.any(SnapshotDescriptor),
      { trace },
    ]);

    // 2. Assert that getting a Snapshot returns a `Snapshot` instance.
    expect(
      engine.get(
        {
          type: 'snapshot',
          id: snapshot.id,
          database: {
            id: db.id,
          },
        },
        { trace },
      ),
    ).resolves.toBeInstanceOf(Snapshot);

    // Assert that `storage.get` was invoked.
    expect(storage.invocations.get.shift()).toEqual([
      expect.any(SnapshotDescriptor),
      { trace },
    ]);

    // Assert that a `StorageGetEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(StorageGetEvent);

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(storage.totalInvocations).toBe(0);
    expect(events.length).toBe(0);
  });

  test('get a branch', async () => {
    const driver = new BunDriver();

    const engine = new Engine({
      storage: ({ events }) => new MockStorage(new MemoryStorage({ driver, events })),
    });

    const storage = engine.storage as MockStorage;

    const events = new Array<StorageGetEvent>();
    engine.events.on(StorageGetEvent.type, (event) => events.push(event));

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

    // 1. Assert that getting a Branch that does not exist throws a
    // `ResourceNotFoundError`.
    expect(
      engine.get({
        type: 'branch',
        id: crypto.randomUUID(),
        database: {
          id: db.id,
        },
      }),
    ).rejects.toThrow(ResourceNotFoundError);

    // Assert that `storage.get` was invoked.
    expect(storage.invocations.get.shift()).toEqual([
      expect.any(BranchDescriptor),
      { trace: expect.any(String) },
    ]);

    // 2. Assert that getting a Branch returns a `Branch` instance.
    expect(
      engine.get(
        {
          type: 'branch',
          id: branch.id,
          database: { id: db.id },
        },
        { trace },
      ),
    ).resolves.toBeInstanceOf(Branch);

    // Assert that `storage.get` was invoked.
    expect(storage.invocations.get.shift()).toEqual([
      expect.any(BranchDescriptor),
      { trace },
    ]);

    // Assert that a `StorageGetEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(StorageGetEvent);

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(storage.totalInvocations).toBe(0);
    expect(events.length).toBe(0);
  });
});
