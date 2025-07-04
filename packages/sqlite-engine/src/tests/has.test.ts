import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import { Selector, StorageHasEvent } from '@sqlite-engine/sdk';
import { Engine } from '@/index';
import { MockStorage } from '@/tests/lib/utils.ts';

describe('engine.has()', () => {
  test('check if a resource exists', async () => {
    const driver = new BunDriver();

    const engine = new Engine({
      storage: ({ events }) => new MockStorage(new MemoryStorage({ driver, events })),
    });

    const storage = engine.storage as MockStorage;

    const events: Array<StorageHasEvent> = [];
    engine.events.on(StorageHasEvent.type, (event) => events.push(event));

    expect(storage.invocations.start.shift()).toEqual([{ trace: expect.any(String) }]);

    // Test --------------------------------------------------------------------

    const id = crypto.randomUUID();
    const trace = crypto.randomUUID();

    // 1. Assert that `engine.has` returns `false` for a Resource that does
    // not exist.
    expect(
      await engine.has(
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
    await engine.create({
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

    // 3. Assert that `engine.has` returns `true` for the Resource.
    expect(
      await engine.has(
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
