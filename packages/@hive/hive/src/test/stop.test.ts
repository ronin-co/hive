import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@hive/bun-driver';
import { MemoryStorage } from '@hive/memory-storage';
import { InstanceStopEvent } from '@hive/sdk/events';
import { Hive } from '@/index';
import { MockStorage } from './lib/utils.ts';

describe('Hive', () => {
  test('stop(opts)', async () => {
    const driver = new BunDriver();

    const hive = new Hive<MockStorage>({
      driver,
      storage: new MockStorage(new MemoryStorage()),
    });

    const events: Array<InstanceStopEvent> = [];
    hive.events.on(InstanceStopEvent.type, (event) => events.push(event));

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

    // Test --------------------------------------------------------------------

    const trace = crypto.randomUUID();

    // Assert that `stop` resolves.
    const stopped = await hive.stop({ trace });

    // Assert that `stop` returns the `Hive` instance.
    expect(stopped).toBe(hive);

    // Assert that `storage.stop` was invoked.
    expect(hive.storage.invocations.stop.shift()).toEqual([{ trace }]);

    // Assert that an `InstanceStopEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(InstanceStopEvent);

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(hive.storage.totalInvocations).toBe(0);
    expect(events.length).toBe(0);
  });
});
