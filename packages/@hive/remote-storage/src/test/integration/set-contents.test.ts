import { describe, expect, test } from 'bun:test';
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
    describe('setContents(Selector, ByteStream)', () => {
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

        // Modify the Resource on the L1-A instance.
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

        // Propagate the Resource to the L2-A and L3-AA instances.
        await instances.l2A.storage.get(selector);
        await instances.l3AA.storage.get(selector);

        clear(context);

        try {
          // Test ------------------------------------------------------------------

          // Update the contents of the Resource on the target instance.
          await instances.l1A.storage.setContents(selector, SQLITE_FIXTURE);

          // Wait for propagation to complete.
          await sleep(ARTIFICIAL_DELAY);

          // Assert that a `ResourceSetContentsEvent` was emitted on
          // affected instances.
          expect(events.l1A.log.get('resource:set-contents') ?? []).toHaveLength(1);
          expect(events.l2A.log.get('resource:set-contents') ?? []).toHaveLength(1);
          expect(events.l2B.log.get('resource:set-contents') ?? []).toHaveLength(0);
          expect(events.l3AA.log.get('resource:set-contents') ?? []).toHaveLength(1);
          expect(events.l3AB.log.get('resource:set-contents') ?? []).toHaveLength(0);
          expect(events.l3BA.log.get('resource:set-contents') ?? []).toHaveLength(0);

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

        // Modify the Resource on the L1-A instance.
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

        // Propagate the Resource to the L2-A and L3-AA instances.
        await instances.l2A.storage.get(selector);
        await instances.l3AA.storage.get(selector);

        clear(context);

        try {
          // Test ------------------------------------------------------------------

          // Execute a read query on the target instance.
          await instances.l2A.storage.setContents(selector, SQLITE_FIXTURE);

          await sleep(ARTIFICIAL_DELAY);

          // Assert that a `ResourceSetContentsEvent` was emitted on
          // affected instances.
          expect(events.l1A.log.get('resource:set-contents') ?? []).toHaveLength(1);
          expect(events.l2A.log.get('resource:set-contents') ?? []).toHaveLength(1);
          expect(events.l2B.log.get('resource:set-contents') ?? []).toHaveLength(0);
          expect(events.l3AA.log.get('resource:set-contents') ?? []).toHaveLength(1);
          expect(events.l3AB.log.get('resource:set-contents') ?? []).toHaveLength(0);
          expect(events.l3BA.log.get('resource:set-contents') ?? []).toHaveLength(0);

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

        // Modify the Resource on the L1-A instance.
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

        // Propagate the Resource to the L2-A and L3-AA instances.
        await instances.l2A.storage.get(selector);
        await instances.l3AA.storage.get(selector);

        clear(context);

        try {
          // Test ------------------------------------------------------------------

          // Update the contents of the Resource on the target instance.
          await instances.l2B.storage.setContents(selector, SQLITE_FIXTURE);

          // Wait for propagation to complete.
          await sleep(ARTIFICIAL_DELAY);

          // Assert that a `ResourceSetContentsEvent` was emitted on
          // affected instances.
          expect(events.l1A.log.get('resource:set-contents') ?? []).toHaveLength(1);
          expect(events.l2A.log.get('resource:set-contents') ?? []).toHaveLength(1);
          expect(events.l2B.log.get('resource:set-contents') ?? []).toHaveLength(1);
          expect(events.l3AA.log.get('resource:set-contents') ?? []).toHaveLength(1);
          expect(events.l3AB.log.get('resource:set-contents') ?? []).toHaveLength(0);
          expect(events.l3BA.log.get('resource:set-contents') ?? []).toHaveLength(0);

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

        // Modify the Resource on the L1-A instance.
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

        // Propagate the Resource to the L2-A and L3-AA instances.
        await instances.l2A.storage.get(selector);
        await instances.l3AA.storage.get(selector);

        clear(context);

        try {
          // Test ------------------------------------------------------------------

          // Update the contents of the Resource on the target instance.
          await instances.l3AA.storage.setContents(selector, SQLITE_FIXTURE);

          // Wait for propagation to complete.
          await sleep(ARTIFICIAL_DELAY);

          // Assert that a `ResourceSetContentsEvent` was emitted on
          // affected instances.
          expect(events.l1A.log.get('resource:set-contents') ?? []).toHaveLength(1);
          expect(events.l2A.log.get('resource:set-contents') ?? []).toHaveLength(1);
          expect(events.l2B.log.get('resource:set-contents') ?? []).toHaveLength(0);
          expect(events.l3AA.log.get('resource:set-contents') ?? []).toHaveLength(1);
          expect(events.l3AB.log.get('resource:set-contents') ?? []).toHaveLength(0);
          expect(events.l3BA.log.get('resource:set-contents') ?? []).toHaveLength(0);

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

        // Modify the Resource on the L1-A instance.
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

        // Propagate the Resource to the L2-A and L3-AA instances.
        await instances.l2A.storage.get(selector);
        await instances.l3AA.storage.get(selector);

        clear(context);

        try {
          // Test ------------------------------------------------------------------

          // Update the contents of the Resource on the target instance.
          await instances.l3AB.storage.setContents(selector, SQLITE_FIXTURE);

          // Wait for propagation to complete.
          await sleep(ARTIFICIAL_DELAY);

          // Assert that a `ResourceSetContentsEvent` was emitted on
          // affected instances.
          expect(events.l1A.log.get('resource:set-contents') ?? []).toHaveLength(1);
          expect(events.l2A.log.get('resource:set-contents') ?? []).toHaveLength(1);
          expect(events.l2B.log.get('resource:set-contents') ?? []).toHaveLength(0);
          expect(events.l3AA.log.get('resource:set-contents') ?? []).toHaveLength(1);
          expect(events.l3AB.log.get('resource:set-contents') ?? []).toHaveLength(1);
          expect(events.l3BA.log.get('resource:set-contents') ?? []).toHaveLength(0);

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

        // Modify the Resource on the L1-A instance.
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

        // Propagate the Resource to the L2-A and L3-AA instances.
        await instances.l2A.storage.get(selector);
        await instances.l3AA.storage.get(selector);

        clear(context);

        try {
          // Test ------------------------------------------------------------------

          // Update the contents of the Resource on the target instance.
          await instances.l3BA.storage.setContents(selector, SQLITE_FIXTURE);

          // Wait for propagation to complete.
          await sleep(ARTIFICIAL_DELAY);

          // Assert that a `ResourceSetContentsEvent` was emitted on
          // affected instances.
          expect(events.l1A.log.get('resource:set-contents') ?? []).toHaveLength(1);
          expect(events.l2A.log.get('resource:set-contents') ?? []).toHaveLength(1);
          expect(events.l2B.log.get('resource:set-contents') ?? []).toHaveLength(1);
          expect(events.l3AA.log.get('resource:set-contents') ?? []).toHaveLength(1);
          expect(events.l3AB.log.get('resource:set-contents') ?? []).toHaveLength(0);
          expect(events.l3BA.log.get('resource:set-contents') ?? []).toHaveLength(1);

          // Assert that all instances reflect the same state.
          for (const { binary } of await contents(context, selector)) {
            expect(binary).toEqual(SQLITE_FIXTURE);
          }
        } finally {
          await destroy();
        }
      });
    });
  });
});
