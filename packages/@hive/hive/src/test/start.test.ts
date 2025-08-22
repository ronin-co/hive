import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@hive/bun-driver';
import { MemoryStorage } from '@hive/memory-storage';
import { InstanceStartEvent } from '@hive/sdk/events';
import { Hive } from '@/index';
import { MockStorage } from './lib/utils.ts';

describe('hive.start()', () => {
  test('start the hive instance', async () => {
    const driver = new BunDriver();

    const hive = new Hive({
      storage: ({ events }) => new MockStorage(new MemoryStorage({ driver, events })),
    });

    const storage = hive.storage as MockStorage;

    const events: Array<InstanceStartEvent> = [];
    hive.events.on(InstanceStartEvent.type, (event) => events.push(event));

    // Test --------------------------------------------------------------------

    const trace = crypto.randomUUID();

    // 1. Start the `Hive` instance.
    const started = await hive.start({ trace });

    // Assert that `hive.start` returns the `Hive` instance.
    expect(started).toBe(hive);

    // Assert that `storage.start` was invoked.
    expect(storage.invocations.start.shift()).toEqual([{ trace: expect.any(String) }]);

    // Assert that an `InstanceStartEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(InstanceStartEvent);

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(storage.totalInvocations).toBe(0);
    expect(events.length).toBe(0);
  });
});
