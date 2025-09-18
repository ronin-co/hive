import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@hive/bun-driver';
import { MemoryStorage } from '@hive/memory-storage';
import { StorageHasEvent } from '@hive/sdk/events';
import { Selector } from '@hive/sdk/selector';
import { Hive } from '@/index';
import { MockStorage } from '@/test/lib/utils';

describe('Hive', () => {
  test('has(Selector)', async () => {
    const driver = new BunDriver();

    const hive = new Hive<MockStorage>({
      driver,
      storage: new MockStorage(new MemoryStorage()),
    });

    const events: Array<StorageHasEvent> = [];
    hive.events.on(StorageHasEvent.type, (event) => events.push(event));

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

    // Assert that `has` returns `false` for a Resource that does not exist.
    expect(await hive.has(selector, { trace })).toBe(false);

    // Assert that `storage.has` was invoked.
    expect(hive.storage.invocations.has.shift()).toEqual([
      expect.any(Selector),
      { trace },
    ]);

    // Assert that a `StorageHasEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(StorageHasEvent);

    // Create the Resource.
    await hive.create(selector);

    expect(hive.storage.invocations.create.shift()).toEqual([
      expect.any(Selector),
      {
        trace: expect.any(String),
        contents: expect.any(Uint8Array),
      },
    ]);

    // Assert that `hive.has` returns `true` for the Resource.
    expect(await hive.has(selector, { trace })).toBe(true);

    // Assert that `storage.has` was invoked.
    expect(hive.storage.invocations.has.shift()).toEqual([
      expect.any(Selector),
      { trace },
    ]);

    // Assert that a `StorageHasEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(StorageHasEvent);

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(hive.storage.totalInvocations).toBe(0);
    expect(events.length).toBe(0);
  });
});
