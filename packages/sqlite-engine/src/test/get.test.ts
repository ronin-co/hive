import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import {
  Database,
  ResourceNotFoundError,
  Selector,
  StorageGetEvent,
} from '@sqlite-engine/sdk';
import { Engine } from '@/index';
import { MockStorage } from './lib/utils.ts';

describe('engine.get()', () => {
  test('get a resource', async () => {
    const driver = new BunDriver();

    const engine = new Engine({
      storage: ({ events }) => new MockStorage(new MemoryStorage({ driver, events })),
    });

    const storage = engine.storage as MockStorage;

    const events: Array<StorageGetEvent> = [];
    engine.events.on(StorageGetEvent.type, (event) => events.push(event));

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

    // 1. Assert that getting a Resource that does not exist throws a
    // `ResourceNotFoundError`.
    expect(
      engine.get(
        new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
        { trace },
      ),
    ).rejects.toThrow(ResourceNotFoundError);

    // Assert that `storage.get` was invoked.
    expect(storage.invocations.get.shift()).toEqual([expect.any(Selector), { trace }]);

    // 2. Assert that getting a Resource returns a `Database` instance.
    expect(
      engine.get(
        new Selector({
          type: 'database',
          id: resource.id,
        }),
        { trace },
      ),
    ).resolves.toBeInstanceOf(Database);

    // Assert that `storage.get` was invoked.
    expect(storage.invocations.get.shift()).toEqual([expect.any(Selector), { trace }]);

    // Assert that a `StorageGetEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(StorageGetEvent);

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(storage.totalInvocations).toBe(0);
    expect(events.length).toBe(0);
  });
});
