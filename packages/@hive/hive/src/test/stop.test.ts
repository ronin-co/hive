import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@hive/bun-driver';
import { MemoryStorage } from '@hive/memory-storage';
import { InstanceStopEvent } from '@hive/sdk/events';
import { Hive } from '@/index';
import { MockStorage } from './lib/utils.ts';

describe('hive.stop()', () => {
  test('stop the hive instance', async () => {
    const driver = new BunDriver();

    const hive = new Hive({
      storage: ({ events }) => new MockStorage(new MemoryStorage({ driver, events })),
    });

    const storage = hive.storage as MockStorage;

    const events: Array<InstanceStopEvent> = [];
    hive.events.on(InstanceStopEvent.type, (event) => events.push(event));

    expect(storage.invocations.start.shift()).toEqual([{ trace: expect.any(String) }]);

    // Test --------------------------------------------------------------------

    const trace = crypto.randomUUID();

    // 1. Stop the `Hive` instance.
    const stopped = await hive.stop({ trace });

    // Assert that `hive.stop` returns the `Hive` instance.
    expect(stopped).toBe(hive);

    // Assert that `storage.stop` was invoked.
    expect(storage.invocations.stop.shift()).toEqual([{ trace }]);

    // Assert that an `InstanceStopEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(InstanceStopEvent);

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(storage.totalInvocations).toBe(0);
    expect(events.length).toBe(0);
  });
});
