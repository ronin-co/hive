import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@hive/bun-driver';
import { MemoryStorage } from '@hive/memory-storage';
import { ResourceNotFoundError } from '@hive/sdk/errors';
import { StorageDeleteEvent } from '@hive/sdk/events';
import { Selector, type SelectorInput } from '@hive/sdk/selector';
import { Hive } from '@/index';
import { MockStorage } from './lib/utils.ts';

describe('Hive', () => {
  test('delete(Selector)', async () => {
    const driver = new BunDriver();

    const hive = new Hive<MockStorage>({
      driver,
      storage: new MockStorage(new MemoryStorage()),
    });

    const events: Array<StorageDeleteEvent> = [];
    hive.events.on(StorageDeleteEvent.type, (event) => events.push(event));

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

    // Assert that deleting the Resource resolves.
    expect(hive.delete(selector, { trace })).resolves.toBeUndefined();

    // Assert that `storage.delete` was invoked.
    expect(hive.storage.invocations.delete.shift()).toEqual([
      expect.any(Selector),
      { trace },
    ]);

    // Assert that a `StorageDeleteEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(StorageDeleteEvent);

    // Assert that deleting a Resource that does not exist throws a
    // `ResourceNotFoundError`.
    expect(hive.delete(selector, { trace })).rejects.toThrow(ResourceNotFoundError);

    // Assert that `storage.delete` was invoked.
    expect(hive.storage.invocations.delete.shift()).toEqual([
      expect.any(Selector),
      { trace },
    ]);

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(hive.storage.totalInvocations).toBe(0);
    expect(events.length).toBe(0);
  });

  test('delete(SelectorInput)', async () => {
    const driver = new BunDriver();

    const hive = new Hive<MockStorage>({
      driver,
      storage: new MockStorage(new MemoryStorage()),
    });

    const events: Array<StorageDeleteEvent> = [];
    hive.events.on(StorageDeleteEvent.type, (event) => events.push(event));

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

    const selectorInput = {
      type: 'database',
      id: crypto.randomUUID(),
    } satisfies SelectorInput<'database'>;

    await hive.create(selectorInput);

    expect(hive.storage.invocations.create.shift()).toEqual([
      expect.any(Selector),
      {
        trace: expect.any(String),
        contents: expect.any(Uint8Array),
      },
    ]);

    // Test --------------------------------------------------------------------

    const trace = crypto.randomUUID();

    // Assert that deleting the Resource resolves.
    expect(hive.delete(selectorInput, { trace })).resolves.toBeUndefined();

    // Assert that `storage.delete` was invoked.
    expect(hive.storage.invocations.delete.shift()).toEqual([
      expect.any(Selector),
      { trace },
    ]);

    // Assert that a `StorageDeleteEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(StorageDeleteEvent);

    // Assert that deleting a Resource that does not exist throws a
    // `ResourceNotFoundError`.
    expect(hive.delete(selectorInput, { trace })).rejects.toThrow(ResourceNotFoundError);

    // Assert that `storage.delete` was invoked.
    expect(hive.storage.invocations.delete.shift()).toEqual([
      expect.any(Selector),
      { trace },
    ]);

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(hive.storage.totalInvocations).toBe(0);
    expect(events.length).toBe(0);
  });
});
