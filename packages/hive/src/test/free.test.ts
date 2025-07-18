import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@hive/bun-driver';
import { MemoryStorage } from '@hive/memory-storage';
import { StorageFreeEvent } from '@hive/sdk/events';
import { Selector } from '@hive/sdk/selector';
import { Hive } from '@/index';
import { MockStorage } from './lib/utils.ts';

describe('hive.free()', () => {
  test('free a resource', async () => {
    const driver = new BunDriver();

    const hive = new Hive({
      storage: ({ events }) => new MockStorage(new MemoryStorage({ driver, events })),
    });

    const storage = hive.storage as MockStorage;

    const events: Array<StorageFreeEvent> = [];
    hive.events.on(StorageFreeEvent.type, (event) => events.push(event));

    expect(storage.invocations.start.shift()).toEqual([{ trace: expect.any(String) }]);

    const resource = await hive.create(
      new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      }),
    );

    expect(storage.invocations.create.shift()).toEqual([
      expect.any(Selector),
      {
        trace: expect.any(String),
        contents: expect.any(Uint8Array),
      },
    ]);

    // Test --------------------------------------------------------------------

    const trace = crypto.randomUUID();

    // 1. Assert that freeing the Resource resolves.
    expect(
      hive.free(
        new Selector({
          type: 'database',
          id: resource.id,
        }),
        { trace },
      ),
    ).resolves.toBeUndefined();

    // Assert that `storage.free` was invoked.
    expect(storage.invocations.free.shift()).toEqual([expect.any(Selector), { trace }]);

    // Assert that a `StorageFreeEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(StorageFreeEvent);

    // 2. Assert that freeing the Resource again also resolves.
    expect(
      hive.free(
        new Selector({
          type: 'database',
          id: resource.id,
        }),
        { trace },
      ),
    ).resolves.toBeUndefined();

    // Assert that `storage.free` was invoked.
    expect(storage.invocations.free.shift()).toEqual([expect.any(Selector), { trace }]);

    // Assert that a `StorageFreeEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(StorageFreeEvent);

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(storage.totalInvocations).toBe(0);
    expect(events.length).toBe(0);
  });
});
