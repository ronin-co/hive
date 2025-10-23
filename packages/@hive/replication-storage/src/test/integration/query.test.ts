import { describe, expect, test } from 'bun:test';
import { ResourceTransactionEvent } from '@hive/sdk/events';
import { Selector } from '@hive/sdk/selector';
import { SQLITE_FIXTURE } from '@hive/sdk/sqlite';
import { sleep } from 'bun';
import { ARTIFICIAL_DELAY, clear, contents, setup } from './lib/util.ts';

/**
 * During the following tests, Resources will be created and replicated to the
 * following instances (marked with `[]`):
 *
 *             [l1A]
 *            /     \
 *         [l2A]    l2B
 *         /   \       \
 *     [l3AA] l3AB    l3BA
 *
 * After the test logic has completed, the cache state and emitted events will
 * be asserted.
 */

describe('RemoteStorage', () => {
  describe('replication', () => {
    describe('query(Selector, Transaction (read))', () => {
      test('L1-A', async () => {
        // Setup -----------------------------------------------------------------
        const context = await setup();
        const { instances, events, destroy } = context;

        const selector = new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        });

        // Create a Resource on the L1-A instance.
        await instances.l1A.storage.create(selector, {
          contents: SQLITE_FIXTURE,
        });

        // Propagate the Resource to the L2-A and L3-AA instances.
        await instances.l2A.storage.get(selector);
        await instances.l3AA.storage.get(selector);

        clear(context);

        try {
          // Test ------------------------------------------------------------------

          // Execute a read query on the target instance.
          await instances.l1A.storage.query<[{ 1: number }]>(selector, {
            statements: [{ sql: 'SELECT 1', params: null, method: 'all' }],
            mode: 'DEFERRED',
          });

          // Assert that a `ResourceTransactionEvent` was emitted on
          // affected instances.
          expect(events.l1A.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(1);
          expect(events.l2A.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(0);
          expect(events.l2B.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(0);
          expect(events.l3AA.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(
            0,
          );
          expect(events.l3AB.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(
            0,
          );
          expect(events.l3BA.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(
            0,
          );

          // Assert that all instances reflect the same state.
          for (const { binary } of await contents(context, selector)) {
            expect(binary).toEqual(SQLITE_FIXTURE);
          }
        } finally {
          await destroy();
        }
      });

      test('L2-A', async () => {
        // Setup -----------------------------------------------------------------
        const context = await setup();
        const { instances, events, destroy } = context;

        const selector = new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        });

        // Create a Resource on the L1-A instance.
        await instances.l1A.storage.create(selector, {
          contents: SQLITE_FIXTURE,
        });

        // Propagate the Resource to the L2-A and L3-AA instances.
        await instances.l2A.storage.get(selector);
        await instances.l3AA.storage.get(selector);

        clear(context);

        try {
          // Test ------------------------------------------------------------------

          // Execute a read query on the target instance.
          await instances.l2A.storage.query<[{ 1: number }]>(selector, {
            statements: [{ sql: 'SELECT 1', params: null, method: 'all' }],
            mode: 'DEFERRED',
          });

          await sleep(ARTIFICIAL_DELAY);

          // Assert that a `ResourceTransactionEvent` was emitted on
          // affected instances.
          expect(events.l1A.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(0);
          expect(events.l2A.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(1);
          expect(events.l2B.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(0);
          expect(events.l3AA.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(
            0,
          );
          expect(events.l3AB.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(
            0,
          );
          expect(events.l3BA.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(
            0,
          );

          // Assert that all instances reflect the same state.
          for (const { binary } of await contents(context, selector)) {
            expect(binary).toEqual(SQLITE_FIXTURE);
          }
        } finally {
          await destroy();
        }
      });

      test('L2-B', async () => {
        // Setup -----------------------------------------------------------------
        const context = await setup();
        const { instances, events, destroy } = context;

        const selector = new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        });

        // Create a Resource on the L1-A instance.
        await instances.l1A.storage.create(selector, {
          contents: SQLITE_FIXTURE,
        });

        // Propagate the Resource to the L2-A and L3-AA instances.
        await instances.l2A.storage.get(selector);
        await instances.l3AA.storage.get(selector);

        clear(context);

        try {
          // Test ------------------------------------------------------------------

          // Execute a read query on the target instance.
          await instances.l2B.storage.query<[{ 1: number }]>(selector, {
            statements: [{ sql: 'SELECT 1', params: null, method: 'all' }],
            mode: 'DEFERRED',
          });

          // Assert that a `ResourceTransactionEvent` was emitted on
          // affected instances.
          expect(events.l1A.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(1);
          expect(events.l2A.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(0);
          expect(events.l2B.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(1);
          expect(events.l3AA.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(
            0,
          );
          expect(events.l3AB.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(
            0,
          );
          expect(events.l3BA.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(
            0,
          );

          // Assert that all instances reflect the same state.
          for (const { binary } of await contents(context, selector)) {
            expect(binary).toEqual(SQLITE_FIXTURE);
          }
        } finally {
          await destroy();
        }
      });

      test('L3-AA', async () => {
        // Setup -----------------------------------------------------------------
        const context = await setup();
        const { instances, events, destroy } = context;

        const selector = new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        });

        // Create a Resource on the L1-A instance.
        await instances.l1A.storage.create(selector, {
          contents: SQLITE_FIXTURE,
        });

        // Propagate the Resource to the L2-A and L3-AA instances.
        await instances.l2A.storage.get(selector);
        await instances.l3AA.storage.get(selector);

        clear(context);

        try {
          // Test ------------------------------------------------------------------

          // Execute a read query on the target instance.
          await instances.l3AA.storage.query<[{ 1: number }]>(selector, {
            statements: [{ sql: 'SELECT 1', params: null, method: 'all' }],
            mode: 'DEFERRED',
          });

          // Assert that a `ResourceTransactionEvent` was emitted on
          // affected instances.
          expect(events.l1A.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(0);
          expect(events.l2A.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(0);
          expect(events.l2B.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(0);
          expect(events.l3AA.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(
            1,
          );
          expect(events.l3AB.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(
            0,
          );
          expect(events.l3BA.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(
            0,
          );

          // Assert that all instances reflect the same state.
          for (const { binary } of await contents(context, selector)) {
            expect(binary).toEqual(SQLITE_FIXTURE);
          }
        } finally {
          await destroy();
        }
      });

      test('L3-AB', async () => {
        // Setup -----------------------------------------------------------------
        const context = await setup();
        const { instances, events, destroy } = context;

        const selector = new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        });

        // Create a Resource on the L1-A instance.
        await instances.l1A.storage.create(selector, {
          contents: SQLITE_FIXTURE,
        });

        // Propagate the Resource to the L2-A and L3-AA instances.
        await instances.l2A.storage.get(selector);
        await instances.l3AA.storage.get(selector);

        clear(context);

        try {
          // Test ------------------------------------------------------------------

          // Execute a read query on the target instance.
          await instances.l3AB.storage.query<[{ 1: number }]>(selector, {
            statements: [{ sql: 'SELECT 1', params: null, method: 'all' }],
            mode: 'DEFERRED',
          });

          // Assert that a `ResourceTransactionEvent` was emitted on
          // affected instances.
          expect(events.l1A.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(0);
          expect(events.l2A.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(1);
          expect(events.l2B.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(0);
          expect(events.l3AA.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(
            0,
          );
          expect(events.l3AB.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(
            1,
          );
          expect(events.l3BA.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(
            0,
          );

          // Assert that all instances reflect the same state.
          for (const { binary } of await contents(context, selector)) {
            expect(binary).toEqual(SQLITE_FIXTURE);
          }
        } finally {
          await destroy();
        }
      });

      test('L3-BA', async () => {
        // Setup -----------------------------------------------------------------
        const context = await setup();
        const { instances, events, destroy } = context;

        const selector = new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        });

        // Create a Resource on the L1-A instance.
        await instances.l1A.storage.create(selector, {
          contents: SQLITE_FIXTURE,
        });

        // Propagate the Resource to the L2-A and L3-AA instances.
        await instances.l2A.storage.get(selector);
        await instances.l3AA.storage.get(selector);

        clear(context);

        try {
          // Test ------------------------------------------------------------------

          // Execute a read query on the target instance.
          await instances.l3BA.storage.query<[{ 1: number }]>(selector, {
            statements: [{ sql: 'SELECT 1', params: null, method: 'all' }],
            mode: 'DEFERRED',
          });

          // Assert that a `ResourceTransactionEvent` was emitted on
          // affected instances.
          expect(events.l1A.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(1);
          expect(events.l2A.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(0);
          expect(events.l2B.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(1);
          expect(events.l3AA.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(
            0,
          );
          expect(events.l3AB.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(
            0,
          );
          expect(events.l3BA.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(
            1,
          );

          // Assert that all instances reflect the same state.
          for (const { binary } of await contents(context, selector)) {
            expect(binary).toEqual(SQLITE_FIXTURE);
          }
        } finally {
          await destroy();
        }
      });
    });

    describe('query(Selector, Transaction (write))', () => {
      test('L1-A', async () => {
        // Setup -----------------------------------------------------------------
        const context = await setup();
        const { instances, events, destroy } = context;

        const selector = new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        });

        // Create a Resource on the L1-A instance.
        await instances.l1A.storage.create(selector, {
          contents: SQLITE_FIXTURE,
        });

        // Propagate the Resource to the L2-A and L3-AA instances.
        await instances.l2A.storage.get(selector);
        await instances.l3AA.storage.get(selector);

        clear(context);

        try {
          // Test ------------------------------------------------------------------

          // Execute a write query on the target instance.
          await instances.l1A.storage.query(selector, {
            statements: [
              {
                sql: 'CREATE TABLE IF NOT EXISTS samples (sample TEXT);',
                params: null,
                method: 'all',
              },
            ],
            mode: 'DEFERRED',
          });

          // Wait for propagation to finish.
          await sleep(ARTIFICIAL_DELAY);

          // Assert that a `ResourceTransactionEvent` was emitted on
          // affected instances.
          expect(events.l1A.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(1);
          expect(events.l2A.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(1);
          expect(events.l2B.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(0);
          expect(events.l3AA.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(
            1,
          );
          expect(events.l3AB.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(
            0,
          );
          expect(events.l3BA.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(
            0,
          );

          // Assert that all instances reflect the same state.
          for (const binary of await contents(context, selector)) {
            expect(binary).not.toEqual(SQLITE_FIXTURE);
          }
        } finally {
          await destroy();
        }
      });

      test('L2-A', async () => {
        // Setup -----------------------------------------------------------------
        const context = await setup();
        const { instances, events, destroy } = context;

        const selector = new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        });

        // Create a Resource on the L1-A instance.
        await instances.l1A.storage.create(selector, {
          contents: SQLITE_FIXTURE,
        });

        // Propagate the Resource to the L2-A and L3-AA instances.
        await instances.l2A.storage.get(selector);
        await instances.l3AA.storage.get(selector);

        clear(context);

        try {
          // Test ------------------------------------------------------------------

          // Execute a write query on the target instance.
          await instances.l2A.storage.query(selector, {
            statements: [
              {
                sql: 'CREATE TABLE IF NOT EXISTS samples (sample TEXT);',
                params: null,
                method: 'all',
              },
            ],
            mode: 'DEFERRED',
          });

          // Wait for propagation to finish.
          await sleep(ARTIFICIAL_DELAY);

          // Assert that a `ResourceTransactionEvent` was emitted on
          // affected instances.
          expect(events.l1A.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(1);
          expect(events.l2A.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(1);
          expect(events.l2B.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(0);
          expect(events.l3AA.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(
            1,
          );
          expect(events.l3AB.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(
            0,
          );
          expect(events.l3BA.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(
            0,
          );

          // Assert that all instances reflect the same state.
          for (const { binary } of await contents(context, selector)) {
            expect(binary).not.toEqual(SQLITE_FIXTURE);
          }
        } finally {
          await destroy();
        }
      });

      test('L2-B', async () => {
        // Setup -----------------------------------------------------------------
        const context = await setup();
        const { instances, events, destroy } = context;

        const selector = new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        });

        // Create a Resource on the L1-A instance.
        await instances.l1A.storage.create(selector, {
          contents: SQLITE_FIXTURE,
        });

        // Propagate the Resource to the L2-A and L3-AA instances.
        await instances.l2A.storage.get(selector);
        await instances.l3AA.storage.get(selector);

        clear(context);

        try {
          // Test ------------------------------------------------------------------

          // Execute a write query on the target instance.
          await instances.l2B.storage.query(selector, {
            statements: [
              {
                sql: 'CREATE TABLE IF NOT EXISTS samples (sample TEXT);',
                params: null,
                method: 'all',
              },
            ],
            mode: 'DEFERRED',
          });

          await sleep(ARTIFICIAL_DELAY);

          // Assert that a `ResourceTransactionEvent` was emitted on
          // affected instances.
          expect(events.l1A.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(1);
          expect(events.l2A.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(1);
          expect(events.l2B.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(1);
          expect(events.l3AA.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(
            1,
          );
          expect(events.l3AB.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(
            0,
          );
          expect(events.l3BA.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(
            0,
          );

          // Assert that all instances reflect the same state.
          for (const { binary } of await contents(context, selector)) {
            expect(binary).not.toEqual(SQLITE_FIXTURE);
          }
        } finally {
          await destroy();
        }
      });

      test('L3-AA', async () => {
        // Setup -----------------------------------------------------------------
        const context = await setup();
        const { instances, events, destroy } = context;

        const selector = new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        });

        // Create a Resource on the L1-A instance.
        await instances.l1A.storage.create(selector, {
          contents: SQLITE_FIXTURE,
        });

        // Propagate the Resource to the L2-A and L3-AA instances.
        await instances.l2A.storage.get(selector);
        await instances.l3AA.storage.get(selector);

        clear(context);

        try {
          // Test ------------------------------------------------------------------

          // Execute a write query on the target instance.
          await instances.l3AA.storage.query(selector, {
            statements: [
              {
                sql: 'CREATE TABLE IF NOT EXISTS samples (sample TEXT);',
                params: null,
                method: 'all',
              },
            ],
            mode: 'DEFERRED',
          });

          await sleep(ARTIFICIAL_DELAY);

          // Assert that a `ResourceTransactionEvent` was emitted on
          // affected instances.
          expect(events.l1A.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(1);
          expect(events.l2A.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(1);
          expect(events.l2B.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(0);
          expect(events.l3AA.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(
            1,
          );
          expect(events.l3AB.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(
            0,
          );
          expect(events.l3BA.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(
            0,
          );

          // Assert that all instances reflect the same state.
          for (const { binary } of await contents(context, selector)) {
            expect(binary).not.toEqual(SQLITE_FIXTURE);
          }
        } finally {
          await destroy();
        }
      });

      test('L3-AB', async () => {
        // Setup -----------------------------------------------------------------
        const context = await setup();
        const { instances, events, destroy } = context;

        const selector = new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        });

        // Create a Resource on the L1-A instance.
        await instances.l1A.storage.create(selector, {
          contents: SQLITE_FIXTURE,
        });

        // Propagate the Resource to the L2-A and L3-AA instances.
        await instances.l2A.storage.get(selector);
        await instances.l3AA.storage.get(selector);

        clear(context);

        try {
          // Test ------------------------------------------------------------------

          // Execute a write query on the target instance.
          await instances.l3AB.storage.query(selector, {
            statements: [
              {
                sql: 'CREATE TABLE IF NOT EXISTS samples (sample TEXT);',
                params: null,
                method: 'all',
              },
            ],
            mode: 'DEFERRED',
          });

          await sleep(ARTIFICIAL_DELAY);

          // Assert that a `ResourceTransactionEvent` was emitted on
          // affected instances.
          expect(events.l1A.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(1);
          expect(events.l2A.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(1);
          expect(events.l2B.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(0);
          expect(events.l3AA.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(
            1,
          );
          expect(events.l3AB.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(
            1,
          );
          expect(events.l3BA.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(
            0,
          );

          // Assert that all instances reflect the same state.
          for (const { binary } of await contents(context, selector)) {
            expect(binary).not.toEqual(SQLITE_FIXTURE);
          }
        } finally {
          await destroy();
        }
      });

      test('L3-BA', async () => {
        // Setup -----------------------------------------------------------------
        const context = await setup();
        const { instances, events, destroy } = context;

        const selector = new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        });

        // Create a Resource on the L1-A instance.
        await instances.l1A.storage.create(selector, {
          contents: SQLITE_FIXTURE,
        });

        // Propagate the Resource to the L2-A and L3-AA instances.
        await instances.l2A.storage.get(selector);
        await instances.l3AA.storage.get(selector);

        clear(context);

        try {
          // Test ------------------------------------------------------------------

          // Execute a write query on the target instance.
          await instances.l3BA.storage.query(selector, {
            statements: [
              {
                sql: 'CREATE TABLE IF NOT EXISTS samples (sample TEXT);',
                params: null,
                method: 'all',
              },
            ],
            mode: 'DEFERRED',
          });

          await sleep(ARTIFICIAL_DELAY);

          // Assert that a `ResourceTransactionEvent` was emitted on
          // affected instances.
          expect(events.l1A.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(1);
          expect(events.l2A.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(1);
          expect(events.l2B.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(1);
          expect(events.l3AA.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(
            1,
          );
          expect(events.l3AB.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(
            0,
          );
          expect(events.l3BA.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(
            1,
          );

          // Assert that all instances reflect the same state.
          for (const { binary } of await contents(context, selector)) {
            expect(binary).not.toEqual(SQLITE_FIXTURE);
          }
        } finally {
          await destroy();
        }
      });
    });
  });
});
