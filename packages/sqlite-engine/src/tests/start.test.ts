import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import { EngineStartEvent } from '@sqlite-engine/sdk';
import { Engine } from 'sqlite-engine';
import { MockStorage } from '~/tests/utils';

describe('engine.start()', () => {
  test('start the engine instance', async () => {
    const driver = new BunDriver();

    const engine = new Engine({
      storage: ({ events }) => new MockStorage(new MemoryStorage({ driver, events })),
    });

    const storage = engine.storage as MockStorage;

    const events = new Array<EngineStartEvent>();
    engine.events.on(EngineStartEvent.type, (event) => events.push(event));

    // Test --------------------------------------------------------------------

    const trace = crypto.randomUUID();

    // 1. Start the `Engine` instance.
    const started = await engine.start({ trace });

    // Assert that `engine.start` returns the `Engine` instance.
    expect(started).toBe(engine);

    // Assert that `storage.start` was invoked.
    expect(storage.invocations.start.shift()).toEqual([{ trace: expect.any(String) }]);

    // Assert that an `EngineStartEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(EngineStartEvent);

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(storage.totalInvocations).toBe(0);
    expect(events.length).toBe(0);
  });
});
