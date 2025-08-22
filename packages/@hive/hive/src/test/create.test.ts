import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@hive/bun-driver';
import { MemoryStorage } from '@hive/memory-storage';
import { Database } from '@hive/sdk/database';
import { ResourceExistsError } from '@hive/sdk/errors';
import { StorageCreateEvent } from '@hive/sdk/events';
import { Selector } from '@hive/sdk/selector';
import { SQLITE_FIXTURE } from '@hive/sdk/sqlite';
import { Hive } from '@/index';
import { MockStorage } from './lib/utils.ts';

describe('hive.create()', () => {
  test('create a resource by `Selector`', async () => {
    const driver = new BunDriver();

    const hive = new Hive({
      storage: ({ events }) => new MockStorage(new MemoryStorage({ driver, events })),
    });

    const storage = hive.storage as MockStorage;

    const events: Array<StorageCreateEvent> = [];
    hive.events.on(StorageCreateEvent.type, (event) => events.push(event));

    expect(storage.invocations.start.shift()).toEqual([{ trace: expect.any(String) }]);

    // Test --------------------------------------------------------------------

    const trace = crypto.randomUUID();

    // 1. Create a Resource.
    const resource = await hive.create(
      new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      }),
      { trace },
    );

    // Assert that `hive.create` returns a `Database` instance.
    expect(resource).toBeInstanceOf(Database);

    // Assert that `storage.create` was invoked.
    expect(storage.invocations.create.shift()).toEqual([
      expect.any(Selector),
      {
        trace,
        contents: expect.any(Uint8Array),
      },
    ]);

    // Assert that a `StorageCreateEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(StorageCreateEvent);

    // 2. Assert that creating a Resource with the same identifier throws a
    // `ResourceExistsError`.
    expect(
      hive.create(
        new Selector({
          type: 'database',
          id: resource.id,
        }),
      ),
    ).rejects.toThrow(ResourceExistsError);

    // Assert that `storage.create` was invoked.
    expect(storage.invocations.create.shift()).toEqual([
      expect.any(Selector),
      {
        trace: expect.any(String),
        contents: expect.any(Uint8Array),
      },
    ]);

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(storage.totalInvocations).toBe(0);
    expect(events.length).toBe(0);
  });

  test('create a resource by `SelectorInput`', async () => {
    const driver = new BunDriver();

    const hive = new Hive({
      storage: ({ events }) => new MockStorage(new MemoryStorage({ driver, events })),
    });

    const storage = hive.storage as MockStorage;

    const events: Array<StorageCreateEvent> = [];
    hive.events.on(StorageCreateEvent.type, (event) => events.push(event));

    expect(storage.invocations.start.shift()).toEqual([{ trace: expect.any(String) }]);

    // Test --------------------------------------------------------------------

    const trace = crypto.randomUUID();

    // 1. Create a Resource.
    const resource = await hive.create(
      {
        type: 'database',
        id: crypto.randomUUID(),
      },
      { trace },
    );

    // Assert that `hive.create` returns a `Database` instance.
    expect(resource).toBeInstanceOf(Database);

    // Assert that `storage.create` was invoked.
    expect(storage.invocations.create.shift()).toEqual([
      expect.any(Selector),
      {
        trace,
        contents: expect.any(Uint8Array),
      },
    ]);

    // Assert that a `StorageCreateEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(StorageCreateEvent);

    // 2. Assert that creating a Resource with the same identifier throws a
    // `ResourceExistsError`.
    expect(
      hive.create({
        type: 'database',
        id: resource.id,
      }),
    ).rejects.toThrow(ResourceExistsError);

    // Assert that `storage.create` was invoked.
    expect(storage.invocations.create.shift()).toEqual([
      expect.any(Selector),
      {
        trace: expect.any(String),
        contents: expect.any(Uint8Array),
      },
    ]);

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(storage.totalInvocations).toBe(0);
    expect(events.length).toBe(0);
  });

  test('create a resource with binary contents', async () => {
    const driver = new BunDriver();

    const hive = new Hive({
      storage: ({ events }) => new MockStorage(new MemoryStorage({ driver, events })),
    });

    const storage = hive.storage as MockStorage;

    const events: Array<StorageCreateEvent> = [];
    hive.events.on(StorageCreateEvent.type, (event) => events.push(event));

    expect(storage.invocations.start.shift()).toEqual([{ trace: expect.any(String) }]);

    // Test --------------------------------------------------------------------

    const trace = crypto.randomUUID();

    // 1. Create a Resource.
    const resource = await hive.create(
      {
        type: 'database',
        id: crypto.randomUUID(),
      },
      { contents: SQLITE_FIXTURE, trace },
    );

    // Assert that `hive.create` returns a `Database` instance.
    expect(resource).toBeInstanceOf(Database);

    // Assert that `storage.create` was invoked.
    expect(storage.invocations.create.shift()).toEqual([
      expect.any(Selector),
      {
        trace,
        contents: expect.any(Uint8Array),
      },
    ]);

    // Assert that a `StorageCreateEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(StorageCreateEvent);

    // 2. Assert that creating a Resource with the same identifier throws a
    // `ResourceExistsError`.
    expect(
      hive.create({
        type: 'database',
        id: resource.id,
      }),
    ).rejects.toThrow(ResourceExistsError);

    // Assert that `storage.create` was invoked.
    expect(storage.invocations.create.shift()).toEqual([
      expect.any(Selector),
      {
        trace: expect.any(String),
        contents: expect.any(Uint8Array),
      },
    ]);

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(storage.totalInvocations).toBe(0);
    expect(events.length).toBe(0);
  });

  test('create a resource from contents of another resource', async () => {
    const driver = new BunDriver();

    const hive = new Hive({
      storage: ({ events }) => new MockStorage(new MemoryStorage({ driver, events })),
    });

    const storage = hive.storage as MockStorage;

    const events: Array<StorageCreateEvent> = [];
    hive.events.on(StorageCreateEvent.type, (event) => events.push(event));

    expect(storage.invocations.start.shift()).toEqual([{ trace: expect.any(String) }]);

    const sample = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await storage.create(sample, {
      contents: SQLITE_FIXTURE,
      trace: expect.any(String),
    });

    expect(storage.invocations.create.shift()).toBeDefined();

    expect(events.shift()).toBeInstanceOf(StorageCreateEvent);

    // Test --------------------------------------------------------------------

    const trace = crypto.randomUUID();

    // 1. Create a Resource.
    const resource = await hive.create(
      {
        type: 'database',
        id: crypto.randomUUID(),
      },
      { contents: sample, trace },
    );

    // Assert that `hive.create` returns a `Database` instance.
    expect(resource).toBeInstanceOf(Database);

    // Assert that `storage.create` was invoked.
    expect(storage.invocations.create.shift()).toEqual([
      expect.any(Selector),
      {
        trace,
        contents: expect.any(Selector),
      },
    ]);

    // Assert that a `StorageCreateEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(StorageCreateEvent);

    // 2. Assert that creating a Resource with the same identifier throws a
    // `ResourceExistsError`.
    expect(
      hive.create({
        type: 'database',
        id: resource.id,
      }),
    ).rejects.toThrow(ResourceExistsError);

    // Assert that `storage.create` was invoked.
    expect(storage.invocations.create.shift()).toEqual([
      expect.any(Selector),
      {
        trace: expect.any(String),
        contents: expect.any(Uint8Array),
      },
    ]);

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(storage.totalInvocations).toBe(0);
    expect(events.length).toBe(0);
  });
});
