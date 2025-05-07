import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import {
  DatabaseDescriptor,
  ResourceNotFoundError,
  ResourceRestoreEvent,
  SnapshotDescriptor,
} from '@sqlite-engine/sdk';
import { Engine } from 'sqlite-engine';
import { MockStorage } from '~/tests/utils';

describe('engine.restore()', () => {
  test('restore a snapshot', async () => {
    const driver = new BunDriver();

    const engine = new Engine({
      storage: ({ events }) => new MockStorage(new MemoryStorage({ driver, events })),
    });

    const storage = engine.storage as MockStorage;

    const events = new Array<ResourceRestoreEvent>();
    engine.events.on(ResourceRestoreEvent.type, (event) => events.push(event));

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
      database: { id: db.id },
    });

    expect(storage.invocations.create.shift()).toEqual([
      expect.any(SnapshotDescriptor),
      expect.any(Uint8Array),
      { trace: expect.any(String) },
    ]);

    // Test --------------------------------------------------------------------

    const trace = crypto.randomUUID();

    // 1. Restore the Snapshot.
    await engine.restore({ id: snapshot.id, database: { id: db.id } }, { trace });

    // Assert that `storage.restore` was invoked.
    expect(storage.invocations.restore.shift()).toEqual([
      expect.any(SnapshotDescriptor),
      expect.any(DatabaseDescriptor),
      { trace },
    ]);

    // Assert that a `ResourceRestoreEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(ResourceRestoreEvent);

    // 2. Assert that restoring a Snapshot that does not exist throws a
    // `ResourceNotFoundError`.
    expect(
      engine.restore({ id: crypto.randomUUID(), database: { id: db.id } }, { trace }),
    ).rejects.toThrow(ResourceNotFoundError);

    // Assert that `storage.restore` was invoked.
    expect(storage.invocations.restore.shift()).toEqual([
      expect.any(SnapshotDescriptor),
      expect.any(DatabaseDescriptor),
      { trace },
    ]);

    expect(storage.totalInvocations).toBe(0);
    expect(events.length).toBe(0);
  });
});
