import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@hive/bun-driver';
import { MemoryStorage } from '@hive/memory-storage';
import { Database } from '@hive/sdk/database';
import { ResourceExistsError } from '@hive/sdk/errors';
import { StorageCreateEvent } from '@hive/sdk/events';
import { Selector, type SelectorInput } from '@hive/sdk/selector';
import { SQLITE_FIXTURE } from '@hive/sdk/sqlite';
import { Hive } from '@/index';
import { MockStorage } from './lib/utils.ts';

describe('Hive', () => {
  test('create(Selector)', async () => {
    const driver = new BunDriver();

    const hive = new Hive<MockStorage>({
      driver,
      storage: new MockStorage(new MemoryStorage()),
    });

    const events: Array<StorageCreateEvent> = [];
    hive.events.on(StorageCreateEvent.type, (event) => events.push(event));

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

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    // Assert that `create` resolves.
    const { resource, metadata } = await hive.create(selector, { trace });

    // Assert that the expected resource is returned.
    expect(resource).toBeInstanceOf(Database);

    // Assert that the expected metadata is returned.
    expect(metadata).toEqual({
      key: expect.any(String),
      type: 'database',
      parent: null,
      size: expect.any(Number),
      indexedAt: expect.any(Date),
      createdAt: expect.any(Date),
      modifiedAt: null,
    });

    // Assert that `storage.create` was invoked.
    expect(hive.storage.invocations.create.shift()).toEqual([
      expect.any(Selector),
      {
        trace,
        contents: expect.any(Uint8Array),
      },
    ]);

    // Assert that a `StorageCreateEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(StorageCreateEvent);

    // Assert that creating a Resource with the same identifier throws a
    // `ResourceExistsError`.
    expect(hive.create(selector)).rejects.toThrow(ResourceExistsError);

    // Assert that `storage.create` was invoked.
    expect(hive.storage.invocations.create.shift()).toEqual([
      expect.any(Selector),
      {
        trace: expect.any(String),
        contents: expect.any(Uint8Array),
      },
    ]);

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(hive.storage.totalInvocations).toBe(0);
    expect(events.length).toBe(0);
  });

  test('create(SelectorInput)', async () => {
    const driver = new BunDriver();

    const hive = new Hive<MockStorage>({
      driver,
      storage: new MockStorage(new MemoryStorage()),
    });

    const events: Array<StorageCreateEvent> = [];
    hive.events.on(StorageCreateEvent.type, (event) => events.push(event));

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

    const selectorInput = {
      type: 'database',
      id: crypto.randomUUID(),
    } satisfies SelectorInput<'database'>;

    // Assert that `create` resolves.
    const { resource, metadata } = await hive.create(selectorInput, { trace });

    // Assert that the expected resource is returned.
    expect(resource).toBeInstanceOf(Database);

    // Assert that the expected metadata is returned.
    expect(metadata).toEqual({
      key: expect.any(String),
      type: 'database',
      parent: null,
      size: expect.any(Number),
      indexedAt: expect.any(Date),
      createdAt: expect.any(Date),
      modifiedAt: null,
    });

    // Assert that `storage.create` was invoked.
    expect(hive.storage.invocations.create.shift()).toEqual([
      expect.any(Selector),
      {
        trace,
        contents: expect.any(Uint8Array),
      },
    ]);

    // Assert that a `StorageCreateEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(StorageCreateEvent);

    // Assert that creating a Resource with the same identifier throws a
    // `ResourceExistsError`.
    expect(hive.create(selectorInput)).rejects.toThrow(ResourceExistsError);

    // Assert that `storage.create` was invoked.
    expect(hive.storage.invocations.create.shift()).toEqual([
      expect.any(Selector),
      {
        trace: expect.any(String),
        contents: expect.any(Uint8Array),
      },
    ]);

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(hive.storage.totalInvocations).toBe(0);
    expect(events.length).toBe(0);
  });

  test('create(SelectorInput, { contents: Uint8Array })', async () => {
    const driver = new BunDriver();

    const hive = new Hive<MockStorage>({
      driver,
      storage: new MockStorage(new MemoryStorage()),
    });

    const events: Array<StorageCreateEvent> = [];
    hive.events.on(StorageCreateEvent.type, (event) => events.push(event));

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

    const selectorInput = {
      type: 'database',
      id: crypto.randomUUID(),
    } satisfies SelectorInput<'database'>;

    // Assert that `create` resolves.
    const { resource, metadata } = await hive.create(selectorInput, {
      contents: SQLITE_FIXTURE,
      trace,
    });

    // Assert that the expected resource is returned.
    expect(resource).toBeInstanceOf(Database);

    // Assert that the expected metadata is returned.
    expect(metadata).toEqual({
      key: expect.any(String),
      type: 'database',
      parent: null,
      size: expect.any(Number),
      indexedAt: expect.any(Date),
      createdAt: expect.any(Date),
      modifiedAt: null,
    });

    // Assert that `storage.create` was invoked.
    expect(hive.storage.invocations.create.shift()).toEqual([
      expect.any(Selector),
      {
        trace,
        contents: expect.any(Uint8Array),
      },
    ]);

    // Assert that a `StorageCreateEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(StorageCreateEvent);

    // Assert that creating a Resource with the same identifier throws a
    // `ResourceExistsError`.
    expect(hive.create(selectorInput)).rejects.toThrow(ResourceExistsError);

    // Assert that `storage.create` was invoked.
    expect(hive.storage.invocations.create.shift()).toEqual([
      expect.any(Selector),
      {
        trace: expect.any(String),
        contents: expect.any(Uint8Array),
      },
    ]);

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(hive.storage.totalInvocations).toBe(0);
    expect(events.length).toBe(0);
  });

  test('create(SelectorInput, { contents: Selector })', async () => {
    const driver = new BunDriver();

    const hive = new Hive<MockStorage>({
      driver,
      storage: new MockStorage(new MemoryStorage()),
    });

    const events: Array<StorageCreateEvent> = [];
    hive.events.on(StorageCreateEvent.type, (event) => events.push(event));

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

    const sample = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await hive.storage.create(sample, {
      contents: SQLITE_FIXTURE,
      trace: expect.any(String),
    });

    expect(hive.storage.invocations.create.shift()).toBeDefined();

    expect(events.shift()).toBeInstanceOf(StorageCreateEvent);

    // Test --------------------------------------------------------------------

    const trace = crypto.randomUUID();

    // Assert that `create` resolves.
    const { resource, metadata } = await hive.create(selectorInput, {
      contents: sample,
      trace,
    });

    // Assert that the expected resource is returned.
    expect(resource).toBeInstanceOf(Database);

    // Assert that the expected metadata is returned.
    expect(metadata).toEqual({
      key: expect.any(String),
      type: 'database',
      parent: null,
      size: expect.any(Number),
      indexedAt: expect.any(Date),
      createdAt: expect.any(Date),
      modifiedAt: null,
    });

    // Assert that `storage.create` was invoked.
    expect(hive.storage.invocations.create.shift()).toEqual([
      expect.any(Selector),
      {
        trace,
        contents: expect.any(Selector),
      },
    ]);

    // Assert that a `StorageCreateEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(StorageCreateEvent);

    // Assert that creating a Resource with the same identifier throws a
    // `ResourceExistsError`.
    expect(hive.create(selectorInput)).rejects.toThrow(ResourceExistsError);

    // Assert that `storage.create` was invoked.
    expect(hive.storage.invocations.create.shift()).toEqual([
      expect.any(Selector),
      {
        trace: expect.any(String),
        contents: expect.any(Uint8Array),
      },
    ]);

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(hive.storage.totalInvocations).toBe(0);
    expect(events.length).toBe(0);
  });
});
