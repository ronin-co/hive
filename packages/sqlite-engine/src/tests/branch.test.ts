import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import {
  BranchDescriptor,
  DatabaseDescriptor,
  ResourceBranchEvent,
  ResourceNotFoundError,
} from '@sqlite-engine/sdk';
import { Engine } from 'sqlite-engine';
import { MockStorage } from '~/tests/utils';

describe('engine.branch()', () => {
  test('branch a database', async () => {
    const driver = new BunDriver();

    const engine = new Engine({
      storage: ({ events }) => new MockStorage(new MemoryStorage({ driver, events })),
    });

    const storage = engine.storage as MockStorage;

    const events = new Array<ResourceBranchEvent>();
    engine.events.on(ResourceBranchEvent.type, (event) => events.push(event));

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

    // 1. Branch the Database.
    await engine.branch({ id: crypto.randomUUID(), database: { id: db.id } }, { trace });

    // Assert that `storage.branch` was invoked.
    expect(storage.invocations.branch.shift()).toEqual([
      expect.any(DatabaseDescriptor),
      expect.any(BranchDescriptor),
      { trace },
    ]);

    // Assert that a `ResourceBranchEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(ResourceBranchEvent);

    // 2. Assert that branching a Database that does not exist throws a
    // `ResourceNotFoundError`.
    expect(
      engine.branch(
        { id: crypto.randomUUID(), database: { id: crypto.randomUUID() } },
        { trace },
      ),
    ).rejects.toThrow(ResourceNotFoundError);

    // Assert that `storage.branch` was invoked.
    expect(storage.invocations.branch.shift()).toEqual([
      expect.any(DatabaseDescriptor),
      expect.any(BranchDescriptor),
      { trace },
    ]);

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(storage.totalInvocations).toBe(0);
    expect(events.length).toBe(0);
  });
});
