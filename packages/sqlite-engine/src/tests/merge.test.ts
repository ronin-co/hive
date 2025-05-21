import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import {
  BranchDescriptor,
  DatabaseDescriptor,
  ResourceMergeEvent,
  ResourceNotFoundError,
} from '@sqlite-engine/sdk';
import { Engine } from 'sqlite-engine';
import { MockStorage } from '~/tests/utils';

describe('engine.merge()', () => {
  test('merge a branch', async () => {
    const driver = new BunDriver();

    const engine = new Engine({
      storage: ({ events }) => new MockStorage(new MemoryStorage({ driver, events })),
    });

    const storage = engine.storage as MockStorage;

    const events = new Array<ResourceMergeEvent>();
    engine.events.on(ResourceMergeEvent.type, (event) => events.push(event));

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
      database: { id: db.id },
    });

    expect(storage.invocations.create.shift()).toEqual([
      expect.any(BranchDescriptor),
      expect.any(Uint8Array),
      { trace: expect.any(String) },
    ]);

    // Test --------------------------------------------------------------------

    const trace = crypto.randomUUID();

    // 1. Merge the Branch.
    await engine.merge({ id: branch.id, database: { id: db.id } }, { trace });

    // Assert that `storage.merge` was invoked.
    expect(storage.invocations.merge.shift()).toEqual([
      expect.any(BranchDescriptor),
      expect.any(DatabaseDescriptor),
      { trace },
    ]);

    // Assert that a `ResourceMergeEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(ResourceMergeEvent);

    // 2. Assert that merging a Branch that does not exist throws a
    // `ResourceNotFoundError`.
    expect(
      engine.merge({ id: crypto.randomUUID(), database: { id: db.id } }, { trace }),
    ).rejects.toThrow(ResourceNotFoundError);

    // Assert that `storage.merge` was invoked.
    expect(storage.invocations.merge.shift()).toEqual([
      expect.any(BranchDescriptor),
      expect.any(DatabaseDescriptor),
      { trace },
    ]);

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(storage.totalInvocations).toBe(0);
    expect(events.length).toBe(0);
  });
});
