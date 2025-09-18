import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@hive/bun-driver';
import { MemoryStorage } from '@hive/memory-storage';
import { StorageFreeEvent } from '@hive/sdk/events';
import { Selector } from '@hive/sdk/selector';
import { Hive } from '@/index';
import { MockStorage } from './lib/utils.ts';

describe('Hive', () => {
  test('free(Selector)', async () => {
    const driver = new BunDriver();

    const hive = new Hive<MockStorage>({
      driver,
      storage: new MockStorage(new MemoryStorage()),
    });

    const events: Array<StorageFreeEvent> = [];
    hive.events.on(StorageFreeEvent.type, (event) => events.push(event));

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

    await hive.create(selector);

    expect(hive.storage.invocations.create.shift()).toEqual([
      expect.any(Selector),
      {
        trace: expect.any(String),
        contents: expect.any(Uint8Array),
      },
    ]);

    // Test --------------------------------------------------------------------

    const trace = crypto.randomUUID();

    // 1. Assert that freeing the Resource resolves.
    expect(hive.free(selector, { trace })).resolves.toBeUndefined();

    // Assert that `storage.free` was invoked.
    expect(hive.storage.invocations.free.shift()).toEqual([
      expect.any(Selector),
      { trace },
    ]);

    // Assert that a `StorageFreeEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(StorageFreeEvent);

    // 2. Assert that freeing the Resource again also resolves.
    expect(hive.free(selector, { trace })).resolves.toBeUndefined();

    // Assert that `storage.free` was invoked.
    expect(hive.storage.invocations.free.shift()).toEqual([
      expect.any(Selector),
      { trace },
    ]);

    // Assert that a `StorageFreeEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(StorageFreeEvent);

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(hive.storage.totalInvocations).toBe(0);
    expect(events.length).toBe(0);
  });
});
