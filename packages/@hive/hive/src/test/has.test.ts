import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@hive/bun-driver';
import { MemoryStorage } from '@hive/memory-storage';
import { StorageHasEvent } from '@hive/sdk/events';
import { Selector } from '@hive/sdk/selector';
import { Hive } from '@/index';
import { MockStorage } from '@/test/lib/utils';

describe('hive.has()', () => {
  test('check if a resource exists', async () => {
    const driver = new BunDriver();

    const hive = new Hive({
      storage: ({ events }) => new MockStorage(new MemoryStorage({ driver, events })),
    });

    const storage = hive.storage as MockStorage;

    const events: Array<StorageHasEvent> = [];
    hive.events.on(StorageHasEvent.type, (event) => events.push(event));

    expect(storage.invocations.start.shift()).toEqual([{ trace: expect.any(String) }]);

    // Test --------------------------------------------------------------------

    const id = crypto.randomUUID();
    const trace = crypto.randomUUID();

    // 1. Assert that `hive.has` returns `false` for a Resource that does
    // not exist.
    expect(
      await hive.has(
        new Selector({
          type: 'database',
          id,
        }),
        { trace },
      ),
    ).toBe(false);

    // Assert that `storage.has` was invoked.
    expect(storage.invocations.has.shift()).toEqual([expect.any(Selector), { trace }]);

    // Assert that a `StorageHasEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(StorageHasEvent);

    // 2. Create the Resource.
    await hive.create({
      type: 'database',
      id,
    });

    expect(storage.invocations.create.shift()).toEqual([
      expect.any(Selector),
      {
        trace: expect.any(String),
        contents: expect.any(Uint8Array),
      },
    ]);

    // 3. Assert that `hive.has` returns `true` for the Resource.
    expect(
      await hive.has(
        {
          type: 'database',
          id,
        },
        { trace },
      ),
    ).toBe(true);

    // Assert that `storage.has` was invoked.
    expect(storage.invocations.has.shift()).toEqual([expect.any(Selector), { trace }]);

    // Assert that a `StorageHasEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(StorageHasEvent);

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(storage.totalInvocations).toBe(0);
    expect(events.length).toBe(0);
  });
});
