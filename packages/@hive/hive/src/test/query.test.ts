import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@hive/bun-driver';
import { MemoryStorage } from '@hive/memory-storage';
import { ResourceNotFoundError } from '@hive/sdk/errors';
import { ResourceTransactionEvent } from '@hive/sdk/events';
import { Selector } from '@hive/sdk/selector';
import { Hive } from '@/index';
import { MockStorage } from './lib/utils.ts';

describe('hive.query()', () => {
  test('query a resource', async () => {
    const driver = new BunDriver();

    const hive = new Hive({
      storage: ({ events }) => new MockStorage(new MemoryStorage({ driver, events })),
    });

    const storage = hive.storage as MockStorage;

    const events: Array<ResourceTransactionEvent> = [];
    hive.events.on(ResourceTransactionEvent.type, (event) => events.push(event));

    expect(storage.invocations.start.shift()).toEqual([{ trace: expect.any(String) }]);

    const resource = await hive.create(
      new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      }),
    );

    expect(storage.invocations.create.shift()).toEqual([
      expect.any(Selector),
      {
        trace: expect.any(String),
        contents: expect.any(Uint8Array),
      },
    ]);

    // Test --------------------------------------------------------------------

    const trace = crypto.randomUUID();

    // 1. Assert that querying a Resource that does not exist throws a
    // `ResourceNotFoundError`.
    expect(
      hive.query<[{ 1: number }]>(
        new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
        [
          {
            sql: 'SELECT 1;',
            params: null,
            method: 'all',
          },
        ],
        { trace },
      ),
    ).rejects.toThrow(ResourceNotFoundError);

    // Assert that `storage.query` was invoked.
    expect(storage.invocations.query.shift()).toEqual([
      expect.any(Selector),
      {
        statements: [
          {
            sql: 'SELECT 1;',
            params: null,
            method: 'all',
          },
        ],
        mode: 'DEFERRED',
      },
      { trace },
    ]);

    // 2. Assert that querying a Resource returns the expected results.
    expect(
      hive.query<[{ 1: number }]>(
        new Selector({
          type: 'database',
          id: resource.id,
        }),
        [
          {
            sql: 'SELECT 1;',
            params: null,
            method: 'all',
          },
        ],
        { trace },
      ),
    ).resolves.toEqual([
      {
        statement: {
          sql: 'SELECT 1;',
          params: null,
          method: 'all',
        },
        rows: [{ 1: 1 }],
      },
    ]);

    // Assert that `storage.query` was invoked.
    expect(storage.invocations.query.shift()).toEqual([
      expect.any(Selector),
      {
        statements: [
          {
            sql: 'SELECT 1;',
            params: null,
            method: 'all',
          },
        ],
        mode: 'DEFERRED',
      },
      { trace },
    ]);

    // Assert that a `ResourceTransactionEvent` event was emitted.
    expect(events.shift()).toBeInstanceOf(ResourceTransactionEvent);

    // Assert that no other Storage methods were invoked or events were emitted.
    expect(storage.totalInvocations).toBe(0);
    expect(events.length).toBe(0);
  });
});
