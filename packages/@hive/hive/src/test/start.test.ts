import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@hive/bun-driver';
import { MemoryStorage } from '@hive/memory-storage';
import { InstanceStartEvent } from '@hive/sdk/events';
import { Hive } from '@/index';
import { MockStorage } from './lib/utils.ts';

describe('Hive', () => {
  test('start(opts)', async () => {
    const driver = new BunDriver();

    const hive = new Hive<MockStorage>({
      driver,
      storage: new MockStorage(new MemoryStorage()),
    });

    const events: Array<InstanceStartEvent> = [];
    hive.events.on(InstanceStartEvent.type, (event) => events.push(event));

    // Test --------------------------------------------------------------------

    const trace = crypto.randomUUID();

    // Assert that `start` resolves.
    const started = await hive.start({ trace });

    // Assert that `start` returns the `Hive` instance.
    expect(started).toBe(hive);

    // Assert that `storage.start` was invoked.
    expect(hive.storage.invocations.start.shift()).toEqual([
      {
        driver,
        events: hive.events,
        logger: null,
        onError: expect.any(Function),
        trace: expect.any(String),
      },
    ]);

    // Assert that an `InstanceStartEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(InstanceStartEvent);

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(hive.storage.totalInvocations).toBe(0);
    expect(events.length).toBe(0);
  });
});
