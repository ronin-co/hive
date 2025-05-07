import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import { EngineStopEvent } from '@sqlite-engine/sdk';
import { Engine } from 'sqlite-engine';
import { MockStorage } from '~/tests/utils';

describe('engine.stop()', () => {
  test('stop the engine instance', async () => {
    const driver = new BunDriver();

    const engine = new Engine({
      storage: ({ events }) => new MockStorage(new MemoryStorage({ driver, events })),
    });

    const storage = engine.storage as MockStorage;

    const events = new Array<EngineStopEvent>();
    engine.events.on(EngineStopEvent.type, (event) => events.push(event));

    expect(storage.invocations.start.shift()).toEqual([{ trace: expect.any(String) }]);

    // Test --------------------------------------------------------------------

    const trace = crypto.randomUUID();

    // 1. Stop the `Engine` instance.
    const stopped = await engine.stop({ trace });

    // Assert that `engine.stop` returns the `Engine` instance.
    expect(stopped).toBe(engine);

    // Assert that `storage.stop` was invoked.
    expect(storage.invocations.stop.shift()).toEqual([{ trace }]);

    // Assert that an `EngineStopEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(EngineStopEvent);

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(storage.totalInvocations).toBe(0);
    expect(events.length).toBe(0);
  });
});
