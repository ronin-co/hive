import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import {
  DatabaseDescriptor,
  EventEmitter,
  type EventMap,
  INDEX_DB_NAME,
  IndexStartEvent,
  SQLITE_FIXTURE,
} from '@sqlite-engine/sdk';
import { sleep } from 'bun';
import { Index } from 'sqlite-engine';
import { ARTIFICAL_DELAY, MockStorage } from '~/tests/utils';

describe('index.start()', () => {
  test('start the index instance (without previous state)', async () => {
    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();
    const storage = new MockStorage(new MemoryStorage({ driver, events }));

    const index = new Index({
      storage,
      events,
    });

    const log = new Array<IndexStartEvent>();
    events.on(IndexStartEvent.type, (event) => log.push(event));

    // Test --------------------------------------------------------------------

    const trace = crypto.randomUUID();

    // 1. Start the `Index` instance.
    const started = await index.start({ trace });

    // Assert that `index.start` returns the `Index` instance.
    expect(started).toBe(index);

    // Assert that `storage.get` was invoked for the Index database.
    expect(storage.invocations.get.shift()).toEqual([
      expect.any(DatabaseDescriptor),
      { trace },
    ]);

    // Assert that `storage.create` was invoked for the Index database.
    expect(storage.invocations.create.shift()).toEqual([
      expect.any(DatabaseDescriptor),
      expect.any(Uint8Array),
      { trace },
    ]);

    // Assert that an `IndexStartEvent` event was emitted.
    expect(log.shift()).toBeInstanceOf(IndexStartEvent);

    await sleep(ARTIFICAL_DELAY);

    // Assert that `storage.list` was invoked for all Databases.
    expect(storage.invocations.list.shift()).toEqual([{ type: 'database' }, { trace }]);

    // Assert that `storage.list` was invoked for all Snapshots for the Index database.
    expect(storage.invocations.list.shift()).toEqual([
      {
        type: 'snapshot',
        database: {
          id: INDEX_DB_NAME,
        },
      },
      { trace },
    ]);

    // Assert that `storage.list` was invoked for all Branches for the Index database.
    expect(storage.invocations.list.shift()).toEqual([
      {
        type: 'branch',
        database: {
          id: INDEX_DB_NAME,
        },
      },
      { trace },
    ]);

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(storage.totalInvocations).toBe(0);
    expect(log.length).toBe(0);
  });

  test('start the index instance (with previous state)', async () => {
    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();
    const storage = new MockStorage(new MemoryStorage({ driver, events }));

    const index = new Index({
      storage,
      events,
    });

    const log = new Array<IndexStartEvent>();
    events.on(IndexStartEvent.type, (event) => log.push(event));

    const descriptor = new DatabaseDescriptor({ id: INDEX_DB_NAME });

    await storage.create(descriptor, SQLITE_FIXTURE);
    await storage.query(descriptor, {
      statements: [
        'CREATE TABLE IF NOT EXISTS databases (id TEXT PRIMARY KEY);',
        'CREATE TABLE IF NOT EXISTS snapshots (id TEXT PRIMARY KEY, database_id TEXT);',
        'CREATE TABLE IF NOT EXISTS branches (id TEXT PRIMARY KEY, database_id TEXT);',
      ],
      transaction: 'DEFERRED',
      raw: false,
    });

    expect(storage.invocations.create.shift()).toEqual([
      expect.any(DatabaseDescriptor),
      expect.any(Uint8Array),
    ]);

    expect(storage.invocations.query.shift()).toEqual([
      expect.any(DatabaseDescriptor),
      {
        statements: [
          'CREATE TABLE IF NOT EXISTS databases (id TEXT PRIMARY KEY);',
          'CREATE TABLE IF NOT EXISTS snapshots (id TEXT PRIMARY KEY, database_id TEXT);',
          'CREATE TABLE IF NOT EXISTS branches (id TEXT PRIMARY KEY, database_id TEXT);',
        ],
        transaction: 'DEFERRED',
        raw: false,
      },
    ]);

    // Test --------------------------------------------------------------------

    const trace = crypto.randomUUID();

    // 1. Start the `Index` instance.
    const started = await index.start({ trace });

    // Assert that `index.start` returns the `Index` instance.
    expect(started).toBe(index);

    // Assert that `storage.get` was invoked for the Index database.
    expect(storage.invocations.get.shift()).toEqual([
      expect.any(DatabaseDescriptor),
      { trace },
    ]);

    // Assert that an `IndexStartEvent` event was emitted.
    expect(log.shift()).toBeInstanceOf(IndexStartEvent);

    await sleep(ARTIFICAL_DELAY);

    // Assert that `storage.list` was invoked for all Databases.
    expect(storage.invocations.list.shift()).toEqual([{ type: 'database' }, { trace }]);

    // Assert that `storage.list` was invoked for all Snapshots for the Index database.
    expect(storage.invocations.list.shift()).toEqual([
      {
        type: 'snapshot',
        database: {
          id: INDEX_DB_NAME,
        },
      },
      { trace },
    ]);

    // Assert that `storage.list` was invoked for all Branches for the Index database.
    expect(storage.invocations.list.shift()).toEqual([
      {
        type: 'branch',
        database: {
          id: INDEX_DB_NAME,
        },
      },
      { trace },
    ]);

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(storage.totalInvocations).toBe(0);
    expect(log.length).toBe(0);
  });
});
