import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import { ResourceNotFoundError, Selector, StorageDeleteEvent } from '@sqlite-engine/sdk';
import { Engine } from '@/index';
import { MockStorage } from './lib/utils.ts';

describe('engine.delete()', () => {
  test('delete a resource', async () => {
    const driver = new BunDriver();

    const engine = new Engine({
      storage: ({ events }) => new MockStorage(new MemoryStorage({ driver, events })),
    });

    const storage = engine.storage as MockStorage;

    const events: Array<StorageDeleteEvent> = [];
    engine.events.on(StorageDeleteEvent.type, (event) => events.push(event));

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

    // 1. Assert that deleting the Resource resolves.
    expect(
      engine.delete(
        new Selector({
          type: 'database',
          id: resource.id,
        }),
        { trace },
      ),
    ).resolves.toBeUndefined();

    // Assert that `storage.delete` was invoked.
    expect(storage.invocations.delete.shift()).toEqual([expect.any(Selector), { trace }]);

    // Assert that a `StorageDeleteEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(StorageDeleteEvent);

    // 2. Assert that deleting a Resource that does not exist throws a
    // `ResourceNotFoundError`.
    expect(
      engine.delete(
        new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
        { trace },
      ),
    ).rejects.toThrow(ResourceNotFoundError);

    // Assert that `storage.delete` was invoked.
    expect(storage.invocations.delete.shift()).toEqual([expect.any(Selector), { trace }]);

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(storage.totalInvocations).toBe(0);
    expect(events.length).toBe(0);
  });
});
