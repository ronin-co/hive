import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import { Selector, StorageFreeEvent } from '@sqlite-engine/sdk';
import { Engine } from '@/index';
import { MockStorage } from './lib/utils.ts';

describe('engine.free()', () => {
  test('free a resource', async () => {
    const driver = new BunDriver();

    const engine = new Engine({
      storage: ({ events }) => new MockStorage(new MemoryStorage({ driver, events })),
    });

    const storage = engine.storage as MockStorage;

    const events: Array<StorageFreeEvent> = [];
    engine.events.on(StorageFreeEvent.type, (event) => events.push(event));

    expect(storage.invocations.start.shift()).toEqual([{ trace: expect.any(String) }]);

    const resource = await engine.create(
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
      engine.free(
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
      engine.free(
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
