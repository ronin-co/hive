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

describe('ReplicationStorage', () => {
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

        const initialBinaries = await contents(context, selector);

        for (const instance of Object.values(instances))
          await instance.storage.free(selector);

        clear(context);

        // Replicate the Resource to the L2-A and L3-AA instances.
        await instances.l2A.storage.get(selector);
        await instances.l3AA.storage.get(selector);

        try {
          // Test ------------------------------------------------------------------

          // Execute a read query on the target instance.
          await instances.l1A.storage.query<[{ 1: number }]>(selector, {
            statements: [{ sql: 'SELECT 1', params: null, method: 'all' }],
            mode: 'DEFERRED',
          });

          await sleep(ARTIFICIAL_DELAY);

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

          const binaries = await contents(context, selector);

          expect(binaries.l1A).toEqual(initialBinaries.l1A);
          expect(binaries.l2A).toEqual(initialBinaries.l2A);
          expect(binaries.l2B).toEqual(initialBinaries.l2B);
          expect(binaries.l3AA).toEqual(initialBinaries.l3AA);
          expect(binaries.l3AB).toEqual(initialBinaries.l3AB);
          expect(binaries.l3BA).toEqual(initialBinaries.l3BA);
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

        const initialBinaries = await contents(context, selector);

        for (const instance of Object.values(instances))
          await instance.storage.free(selector);

        clear(context);

        // Replicate the Resource to the L2-A and L3-AA instances.
        await instances.l2A.storage.get(selector);
        await instances.l3AA.storage.get(selector);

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

          const binaries = await contents(context, selector);

          expect(binaries.l1A).toEqual(initialBinaries.l1A);
          expect(binaries.l2A).toEqual(initialBinaries.l2A);
          expect(binaries.l2B).toEqual(initialBinaries.l2B);
          expect(binaries.l3AA).toEqual(initialBinaries.l3AA);
          expect(binaries.l3AB).toEqual(initialBinaries.l3AB);
          expect(binaries.l3BA).toEqual(initialBinaries.l3BA);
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

        const initialBinaries = await contents(context, selector);

        for (const instance of Object.values(instances))
          await instance.storage.free(selector);

        clear(context);

        // Replicate the Resource to the L2-A and L3-AA instances.
        await instances.l2A.storage.get(selector);
        await instances.l3AA.storage.get(selector);

        try {
          // Test ------------------------------------------------------------------

          // Execute a read query on the target instance.
          await instances.l2B.storage.query<[{ 1: number }]>(selector, {
            statements: [{ sql: 'SELECT 1', params: null, method: 'all' }],
            mode: 'DEFERRED',
          });

          await sleep(ARTIFICIAL_DELAY);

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

          const binaries = await contents(context, selector);

          expect(binaries.l1A).toEqual(initialBinaries.l1A);
          expect(binaries.l2A).toEqual(initialBinaries.l2A);
          expect(binaries.l2B).toEqual(initialBinaries.l2B);
          expect(binaries.l3AA).toEqual(initialBinaries.l3AA);
          expect(binaries.l3AB).toEqual(initialBinaries.l3AB);
          expect(binaries.l3BA).toEqual(initialBinaries.l3BA);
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

        const initialBinaries = await contents(context, selector);

        for (const instance of Object.values(instances))
          await instance.storage.free(selector);

        clear(context);

        // Replicate the Resource to instances L2-A and L3-AA.
        await instances.l2A.storage.get(selector);
        await instances.l3AA.storage.get(selector);

        try {
          // Test ------------------------------------------------------------------

          // Execute a read query on the target instance.
          await instances.l3AA.storage.query<[{ 1: number }]>(selector, {
            statements: [{ sql: 'SELECT 1', params: null, method: 'all' }],
            mode: 'DEFERRED',
          });

          await sleep(ARTIFICIAL_DELAY);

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

          const binaries = await contents(context, selector);

          expect(binaries.l1A).toEqual(initialBinaries.l1A);
          expect(binaries.l2A).toEqual(initialBinaries.l2A);
          expect(binaries.l2B).toEqual(initialBinaries.l2B);
          expect(binaries.l3AA).toEqual(initialBinaries.l3AA);
          expect(binaries.l3AB).toEqual(initialBinaries.l3AB);
          expect(binaries.l3BA).toEqual(initialBinaries.l3BA);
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

        const initialBinaries = await contents(context, selector);

        for (const instance of Object.values(instances))
          await instance.storage.free(selector);

        clear(context);

        // Replicate the Resource to instances L2-A and L3-AA.
        await instances.l2A.storage.get(selector);
        await instances.l3AA.storage.get(selector);

        try {
          // Test ------------------------------------------------------------------

          // Execute a read query on the target instance.
          await instances.l3AB.storage.query<[{ 1: number }]>(selector, {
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
            1,
          );
          expect(events.l3BA.log.get(ResourceTransactionEvent.type) ?? []).toHaveLength(
            0,
          );

          const binaries = await contents(context, selector);

          expect(binaries.l1A).toEqual(initialBinaries.l1A);
          expect(binaries.l2A).toEqual(initialBinaries.l2A);
          expect(binaries.l2B).toEqual(initialBinaries.l2B);
          expect(binaries.l3AA).toEqual(initialBinaries.l3AA);
          expect(binaries.l3AB).toEqual(initialBinaries.l3AB);
          expect(binaries.l3BA).toEqual(initialBinaries.l3BA);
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

        const initialBinaries = await contents(context, selector);

        for (const instance of Object.values(instances))
          await instance.storage.free(selector);

        clear(context);

        // Replicate the Resource to instances L2-A and L3-AA.
        await instances.l2A.storage.get(selector);
        await instances.l3AA.storage.get(selector);

        try {
          // Test ------------------------------------------------------------------

          // Execute a read query on the target instance.
          await instances.l3BA.storage.query<[{ 1: number }]>(selector, {
            statements: [{ sql: 'SELECT 1', params: null, method: 'all' }],
            mode: 'DEFERRED',
          });

          await sleep(ARTIFICIAL_DELAY);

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

          const binaries = await contents(context, selector);

          expect(binaries.l1A).toEqual(initialBinaries.l1A);
          expect(binaries.l2A).toEqual(initialBinaries.l2A);
          expect(binaries.l2B).toEqual(initialBinaries.l2B);
          expect(binaries.l3AA).toEqual(initialBinaries.l3AA);
          expect(binaries.l3AB).toEqual(initialBinaries.l3AB);
          expect(binaries.l3BA).toEqual(initialBinaries.l3BA);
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

        const initialBinaries = await contents(context, selector);

        for (const instance of Object.values(instances))
          await instance.storage.free(selector);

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
          const binaries = await contents(context, selector);

          expect(binaries.l1A).not.toEqual(initialBinaries.l1A);
          expect(binaries.l2A).not.toEqual(initialBinaries.l2A);
          expect(binaries.l2B).not.toEqual(initialBinaries.l2B);
          expect(binaries.l3AA).not.toEqual(initialBinaries.l3AA);
          expect(binaries.l3AB).not.toEqual(initialBinaries.l3AB);
          expect(binaries.l3BA).not.toEqual(initialBinaries.l3BA);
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

        const initialBinaries = await contents(context, selector);

        for (const instance of Object.values(instances))
          await instance.storage.free(selector);

        clear(context);

        // Replicate the Resource to instances L2-A and L3-AA.
        await instances.l2A.storage.get(selector);
        await instances.l3AA.storage.get(selector);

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
          const bins = await contents(context, selector);

          expect(bins.l1A).not.toEqual(initialBinaries.l1A);
          expect(bins.l2A).not.toEqual(initialBinaries.l2A);
          expect(bins.l2B).not.toEqual(initialBinaries.l2B);
          expect(bins.l3AA).not.toEqual(initialBinaries.l3AA);
          expect(bins.l3AB).not.toEqual(initialBinaries.l3AB);
          expect(bins.l3BA).not.toEqual(initialBinaries.l3BA);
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

        const initialBinaries = await contents(context, selector);

        for (const instance of Object.values(instances))
          await instance.storage.free(selector);

        clear(context);

        // Replicate the Resource to instances L2-A and L3-AA.
        await instances.l2A.storage.get(selector);
        await instances.l3AA.storage.get(selector);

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
          const binaries = await contents(context, selector);

          expect(binaries.l1A).not.toEqual(initialBinaries.l1A);
          expect(binaries.l2A).not.toEqual(initialBinaries.l2A);
          expect(binaries.l2B).not.toEqual(initialBinaries.l2B);
          expect(binaries.l3AA).not.toEqual(initialBinaries.l3AA);
          expect(binaries.l3AB).not.toEqual(initialBinaries.l3AB);
          expect(binaries.l3BA).not.toEqual(initialBinaries.l3BA);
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

        const initialBinaries = await contents(context, selector);

        for (const instance of Object.values(instances))
          await instance.storage.free(selector);

        clear(context);

        // Replicate the Resource to instances L2-A and L3-AA.
        await instances.l2A.storage.get(selector);
        await instances.l3AA.storage.get(selector);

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
          const binaries = await contents(context, selector);

          expect(binaries.l1A).not.toEqual(initialBinaries.l1A);
          expect(binaries.l2A).not.toEqual(initialBinaries.l2A);
          expect(binaries.l2B).not.toEqual(initialBinaries.l2B);
          expect(binaries.l3AA).not.toEqual(initialBinaries.l3AA);
          expect(binaries.l3AB).not.toEqual(initialBinaries.l3AB);
          expect(binaries.l3BA).not.toEqual(initialBinaries.l3BA);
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

        const initialBinaries = await contents(context, selector);

        for (const instance of Object.values(instances))
          await instance.storage.free(selector);

        clear(context);

        // Replicate the Resource to instances L2-A and L3-AA.
        await instances.l2A.storage.get(selector);
        await instances.l3AA.storage.get(selector);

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
          const binaries = await contents(context, selector);

          expect(binaries.l1A).not.toEqual(initialBinaries.l1A);
          expect(binaries.l2A).not.toEqual(initialBinaries.l2A);
          expect(binaries.l2B).not.toEqual(initialBinaries.l2B);
          expect(binaries.l3AA).not.toEqual(initialBinaries.l3AA);
          expect(binaries.l3AB).not.toEqual(initialBinaries.l3AB);
          expect(binaries.l3BA).not.toEqual(initialBinaries.l3BA);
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

        const initialBinaries = await contents(context, selector);

        for (const instance of Object.values(instances))
          await instance.storage.free(selector);

        clear(context);

        // Replicate the Resource to instances L2-A and L3-AA.
        await instances.l2A.storage.get(selector);
        await instances.l3AA.storage.get(selector);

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
          const binaries = await contents(context, selector);

          expect(binaries.l1A).not.toEqual(initialBinaries.l1A);
          expect(binaries.l2A).not.toEqual(initialBinaries.l2A);
          expect(binaries.l2B).not.toEqual(initialBinaries.l2B);
          expect(binaries.l3AA).not.toEqual(initialBinaries.l3AA);
          expect(binaries.l3AB).not.toEqual(initialBinaries.l3AB);
          expect(binaries.l3BA).not.toEqual(initialBinaries.l3BA);
        } finally {
          await destroy();
        }
      });
    });
  });
});
