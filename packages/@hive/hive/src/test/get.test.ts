import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@hive/bun-driver';
import { MemoryStorage } from '@hive/memory-storage';
import { Database } from '@hive/sdk/database';
import { ResourceNotFoundError } from '@hive/sdk/errors';
import { StorageGetEvent } from '@hive/sdk/events';
import { Selector } from '@hive/sdk/selector';
import { Hive } from '@/index';
import { MockStorage } from './lib/utils.ts';

describe('Hive', () => {
  test('get(Selector)', async () => {
    const driver = new BunDriver();

    const hive = new Hive<MockStorage>({
      driver,
      storage: new MockStorage(new MemoryStorage()),
    });

    const events: Array<StorageGetEvent> = [];
    hive.events.on(StorageGetEvent.type, (event) => events.push(event));

    await hive.start();

    expect(hive.storage.invocations.start.shift()).toEqual([
      {
        driver,
        events: hive.events,
        logger: null,
        onError: expect.any(Function),
        trace: expect.any(String),
      },
    ]);

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    // Test --------------------------------------------------------------------

    const trace = crypto.randomUUID();

    // Assert that getting a Resource that does not exist throws a
    // `ResourceNotFoundError`.
    expect(hive.get(selector, { trace })).rejects.toThrow(ResourceNotFoundError);

    // Assert that `storage.get` was invoked.
    expect(hive.storage.invocations.get.shift()).toEqual([
      expect.any(Selector),
      { trace },
    ]);

    await hive.create(selector);

    expect(hive.storage.invocations.create.shift()).toBeDefined();

    // Assert that getting a Resource returns a `Database` instance.
    expect(
      hive.get(selector, { trace }).then(({ resource }) => resource),
    ).resolves.toBeInstanceOf(Database);

    // Assert that `storage.get` was invoked.
    expect(hive.storage.invocations.get.shift()).toEqual([
      expect.any(Selector),
      { trace },
    ]);

    // Assert that a `StorageGetEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(StorageGetEvent);

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(hive.storage.totalInvocations).toBe(0);
    expect(events.length).toBe(0);
  });
});
