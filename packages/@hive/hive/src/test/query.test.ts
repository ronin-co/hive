import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@hive/bun-driver';
import { MemoryStorage } from '@hive/memory-storage';
import { ResourceNotFoundError } from '@hive/sdk/errors';
import { ResourceTransactionEvent } from '@hive/sdk/events';
import { Selector } from '@hive/sdk/selector';
import { Hive } from '@/index';
import { MockStorage } from './lib/utils.ts';

describe('Hive', () => {
  test('query(Selector, Transaction)', async () => {
    const driver = new BunDriver();

    const hive = new Hive<MockStorage>({
      driver,
      storage: new MockStorage(new MemoryStorage()),
    });

    const events: Array<ResourceTransactionEvent> = [];
    hive.events.on(ResourceTransactionEvent.type, (event) => events.push(event));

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

    // Test --------------------------------------------------------------------

    const trace = crypto.randomUUID();

    // Assert that querying a Resource that does not exist throws a
    // `ResourceNotFoundError`.
    expect(
      hive.query<[{ 1: number }]>(
        selector,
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
    expect(hive.storage.invocations.query.shift()).toEqual([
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

    await hive.create(selector);

    expect(hive.storage.invocations.create.shift()).toEqual([
      expect.any(Selector),
      {
        trace: expect.any(String),
        contents: expect.any(Uint8Array),
      },
    ]);

    // Assert that querying a Resource returns the expected results.
    expect(
      hive.query<[{ 1: number }]>(
        selector,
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
    expect(hive.storage.invocations.query.shift()).toEqual([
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
    expect(hive.storage.totalInvocations).toBe(0);
    expect(events.length).toBe(0);
  });
});
