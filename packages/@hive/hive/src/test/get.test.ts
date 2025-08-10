import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@hive/bun-driver';
import { MemoryStorage } from '@hive/memory-storage';
import { Database } from '@hive/sdk/database';
import { ResourceNotFoundError } from '@hive/sdk/errors';
import { StorageGetEvent } from '@hive/sdk/events';
import { Selector } from '@hive/sdk/selector';
import { Hive } from '@/index';
import { MockStorage } from './lib/utils.ts';

describe('hive.get()', () => {
  test('get a resource', async () => {
    const driver = new BunDriver();

    const hive = new Hive({
      storage: ({ events }) => new MockStorage(new MemoryStorage({ driver, events })),
    });

    const storage = hive.storage as MockStorage;

    const events: Array<StorageGetEvent> = [];
    hive.events.on(StorageGetEvent.type, (event) => events.push(event));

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

    // 1. Assert that getting a Resource that does not exist throws a
    // `ResourceNotFoundError`.
    expect(
      hive.get(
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
      hive.get(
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
