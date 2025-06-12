import { describe, expect, test } from 'bun:test';
import { Engine } from '@/index';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import {
  Database,
  ResourceExistsError,
  SQLITE_FIXTURE,
  Selector,
  StorageCreateEvent,
} from '@sqlite-engine/sdk';
import { MockStorage } from './lib/utils.ts';

describe('engine.create()', () => {
  test('create a resource by `Selector`', async () => {
    const driver = new BunDriver();

    const engine = new Engine({
      storage: ({ events }) => new MockStorage(new MemoryStorage({ driver, events })),
    });

    const storage = engine.storage as MockStorage;

    const events = new Array<StorageCreateEvent>();
    engine.events.on(StorageCreateEvent.type, (event) => events.push(event));

    expect(storage.invocations.start.shift()).toEqual([{ trace: expect.any(String) }]);

    // Test --------------------------------------------------------------------

    const trace = crypto.randomUUID();

    // 1. Create a Resource.
    const resource = await engine.create(
      new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      }),
      { trace },
    );

    // Assert that `engine.create` returns a `Database` instance.
    expect(resource).toBeInstanceOf(Database);

    // Assert that `storage.create` was invoked.
    expect(storage.invocations.create.shift()).toEqual([
      expect.any(Selector),
      expect.any(Uint8Array),
      { trace },
    ]);

    // Assert that a `StorageCreateEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(StorageCreateEvent);

    // 2. Assert that creating a Resource with the same identifier throws a
    // `ResourceExistsError`.
    expect(
      engine.create(
        new Selector({
          type: 'database',
          id: resource.id,
        }),
      ),
    ).rejects.toThrow(ResourceExistsError);

    // Assert that `storage.create` was invoked.
    expect(storage.invocations.create.shift()).toEqual([
      expect.any(Selector),
      expect.any(Uint8Array),
      { trace: expect.any(String) },
    ]);

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(storage.totalInvocations).toBe(0);
    expect(events.length).toBe(0);
  });

  test('create a resource by `SelectorInput`', async () => {
    const driver = new BunDriver();

    const engine = new Engine({
      storage: ({ events }) => new MockStorage(new MemoryStorage({ driver, events })),
    });

    const storage = engine.storage as MockStorage;

    const events = new Array<StorageCreateEvent>();
    engine.events.on(StorageCreateEvent.type, (event) => events.push(event));

    expect(storage.invocations.start.shift()).toEqual([{ trace: expect.any(String) }]);

    // Test --------------------------------------------------------------------

    const trace = crypto.randomUUID();

    // 1. Create a Resource.
    const resource = await engine.create(
      {
        type: 'database',
        id: crypto.randomUUID(),
      },
      { trace },
    );

    // Assert that `engine.create` returns a `Database` instance.
    expect(resource).toBeInstanceOf(Database);

    // Assert that `storage.create` was invoked.
    expect(storage.invocations.create.shift()).toEqual([
      expect.any(Selector),
      expect.any(Uint8Array),
      { trace },
    ]);

    // Assert that a `StorageCreateEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(StorageCreateEvent);

    // 2. Assert that creating a Resource with the same identifier throws a
    // `ResourceExistsError`.
    expect(
      engine.create({
        type: 'database',
        id: resource.id,
      }),
    ).rejects.toThrow(ResourceExistsError);

    // Assert that `storage.create` was invoked.
    expect(storage.invocations.create.shift()).toEqual([
      expect.any(Selector),
      expect.any(Uint8Array),
      { trace: expect.any(String) },
    ]);

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(storage.totalInvocations).toBe(0);
    expect(events.length).toBe(0);
  });

  test('create a resource with binary contents', async () => {
    const driver = new BunDriver();

    const engine = new Engine({
      storage: ({ events }) => new MockStorage(new MemoryStorage({ driver, events })),
    });

    const storage = engine.storage as MockStorage;

    const events = new Array<StorageCreateEvent>();
    engine.events.on(StorageCreateEvent.type, (event) => events.push(event));

    expect(storage.invocations.start.shift()).toEqual([{ trace: expect.any(String) }]);

    // Test --------------------------------------------------------------------

    const trace = crypto.randomUUID();

    // 1. Create a Resource.
    const resource = await engine.create(
      {
        type: 'database',
        id: crypto.randomUUID(),
      },
      { contents: SQLITE_FIXTURE, trace },
    );

    // Assert that `engine.create` returns a `Database` instance.
    expect(resource).toBeInstanceOf(Database);

    // Assert that `storage.create` was invoked.
    expect(storage.invocations.create.shift()).toEqual([
      expect.any(Selector),
      expect.any(Uint8Array),
      { trace },
    ]);

    // Assert that a `StorageCreateEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(StorageCreateEvent);

    // 2. Assert that creating a Resource with the same identifier throws a
    // `ResourceExistsError`.
    expect(
      engine.create({
        type: 'database',
        id: resource.id,
      }),
    ).rejects.toThrow(ResourceExistsError);

    // Assert that `storage.create` was invoked.
    expect(storage.invocations.create.shift()).toEqual([
      expect.any(Selector),
      expect.any(Uint8Array),
      { trace: expect.any(String) },
    ]);

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(storage.totalInvocations).toBe(0);
    expect(events.length).toBe(0);
  });

  test('create a resource from contents of another resource', async () => {
    const driver = new BunDriver();

    const engine = new Engine({
      storage: ({ events }) => new MockStorage(new MemoryStorage({ driver, events })),
    });

    const storage = engine.storage as MockStorage;

    const events = new Array<StorageCreateEvent>();
    engine.events.on(StorageCreateEvent.type, (event) => events.push(event));

    expect(storage.invocations.start.shift()).toEqual([{ trace: expect.any(String) }]);

    const sample = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await storage.create(sample, SQLITE_FIXTURE);

    expect(storage.invocations.create.shift()).toEqual([
      expect.any(Selector),
      expect.any(Uint8Array),
    ]);

    expect(events.shift()).toBeInstanceOf(StorageCreateEvent);

    // Test --------------------------------------------------------------------

    const trace = crypto.randomUUID();

    // 1. Create a Resource.
    const resource = await engine.create(
      {
        type: 'database',
        id: crypto.randomUUID(),
      },
      { contents: sample, trace },
    );

    // Assert that `engine.create` returns a `Database` instance.
    expect(resource).toBeInstanceOf(Database);

    // Assert that `storage.create` was invoked.
    expect(storage.invocations.create.shift()).toEqual([
      expect.any(Selector),
      expect.any(Selector),
      { trace },
    ]);

    // Assert that a `StorageCreateEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(StorageCreateEvent);

    // 2. Assert that creating a Resource with the same identifier throws a
    // `ResourceExistsError`.
    expect(
      engine.create({
        type: 'database',
        id: resource.id,
      }),
    ).rejects.toThrow(ResourceExistsError);

    // Assert that `storage.create` was invoked.
    expect(storage.invocations.create.shift()).toEqual([
      expect.any(Selector),
      expect.any(Uint8Array),
      { trace: expect.any(String) },
    ]);

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(storage.totalInvocations).toBe(0);
    expect(events.length).toBe(0);
  });
});
