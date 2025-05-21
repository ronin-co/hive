import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import {
  BranchDescriptor,
  DatabaseDescriptor,
  ResourceNotFoundError,
  SnapshotDescriptor,
  StorageDeleteEvent,
} from '@sqlite-engine/sdk';
import { Engine } from 'sqlite-engine';
import { MockStorage } from '~/tests/utils';

describe('engine.delete()', () => {
  test('delete a database', async () => {
    const driver = new BunDriver();

    const engine = new Engine({
      storage: ({ events }) => new MockStorage(new MemoryStorage({ driver, events })),
    });

    const storage = engine.storage as MockStorage;

    const events = new Array<StorageDeleteEvent>();
    engine.events.on(StorageDeleteEvent.type, (event) => events.push(event));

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

    // 1. Assert that deleting the Database resolves.
    expect(
      engine.delete({ type: 'database', id: db.id }, { trace }),
    ).resolves.toBeUndefined();

    // Assert that `storage.delete` was invoked.
    expect(storage.invocations.delete.shift()).toEqual([
      expect.any(DatabaseDescriptor),
      { trace },
    ]);

    // Assert that a `StorageDeleteEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(StorageDeleteEvent);

    // 2. Assert that deleting a Database that does not exist throws a
    // `ResourceNotFoundError`.
    expect(
      engine.delete({ type: 'database', id: crypto.randomUUID() }, { trace }),
    ).rejects.toThrow(ResourceNotFoundError);

    // Assert that `storage.delete` was invoked.
    expect(storage.invocations.delete.shift()).toEqual([
      expect.any(DatabaseDescriptor),
      { trace },
    ]);

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(storage.totalInvocations).toBe(0);
    expect(events.length).toBe(0);
  });

  test('delete a snapshot', async () => {
    const driver = new BunDriver();

    const engine = new Engine({
      storage: ({ events }) => new MockStorage(new MemoryStorage({ driver, events })),
    });

    const storage = engine.storage as MockStorage;

    const events = new Array<StorageDeleteEvent>();
    engine.events.on(StorageDeleteEvent.type, (event) => events.push(event));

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

    // 1. Assert that deleting the Snapshot resolves.
    expect(
      engine.delete(
        { type: 'snapshot', id: snapshot.id, database: { id: db.id } },
        { trace },
      ),
    ).resolves.toBeUndefined();

    // Assert that `storage.delete` was invoked.
    expect(storage.invocations.delete.shift()).toEqual([
      expect.any(SnapshotDescriptor),
      { trace },
    ]);

    // Assert that a `StorageDeleteEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(StorageDeleteEvent);

    // 2. Assert that deleting a Snapshot that does not exist throws a
    // `ResourceNotFoundError`.
    expect(
      engine.delete(
        { type: 'snapshot', id: crypto.randomUUID(), database: { id: db.id } },
        { trace },
      ),
    ).rejects.toThrow(ResourceNotFoundError);

    // Assert that `storage.delete` was invoked.
    expect(storage.invocations.delete.shift()).toEqual([
      expect.any(SnapshotDescriptor),
      { trace },
    ]);

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(storage.totalInvocations).toBe(0);
    expect(events.length).toBe(0);
  });

  test('delete a branch', async () => {
    const driver = new BunDriver();

    const engine = new Engine({
      storage: ({ events }) => new MockStorage(new MemoryStorage({ driver, events })),
    });

    const storage = engine.storage as MockStorage;

    const events = new Array<StorageDeleteEvent>();
    engine.events.on(StorageDeleteEvent.type, (event) => events.push(event));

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

    // 1. Assert that deleting the Branch resolves.
    expect(
      engine.delete(
        { type: 'branch', id: branch.id, database: { id: db.id } },
        { trace },
      ),
    ).resolves.toBeUndefined();

    // Assert that `storage.delete` was invoked.
    expect(storage.invocations.delete.shift()).toEqual([
      expect.any(BranchDescriptor),
      { trace },
    ]);

    // Assert that a `StorageDeleteEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(StorageDeleteEvent);

    // Assert that deleting a Branch that is not currently loaded does
    // not throw an error.
    expect(
      engine.delete(
        { type: 'branch', id: crypto.randomUUID(), database: { id: db.id } },
        { trace },
      ),
    ).rejects.toThrow(ResourceNotFoundError);

    // Assert that `storage.delete` was invoked.
    expect(storage.invocations.delete.shift()).toEqual([
      expect.any(BranchDescriptor),
      { trace },
    ]);

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(storage.totalInvocations).toBe(0);
    expect(events.length).toBe(0);
  });
});
