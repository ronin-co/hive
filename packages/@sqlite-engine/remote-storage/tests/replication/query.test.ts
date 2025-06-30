import { describe, expect, test } from 'bun:test';
import { Resource, SQLITE_FIXTURE } from '@sqlite-engine/sdk';
import { sleep } from 'bun';
import { Selector } from 'sqlite-engine';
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
    describe('query(Selector, Query (read))', () => {
      test('L1-A', async () => {
        // Setup -----------------------------------------------------------------
        const context = await setup();
        const { instances, events, destroy } = context;

        const resource = new Resource({
          storage: instances.l1A.storage,
          selector: new Selector({
            type: 'database',
            id: crypto.randomUUID(),
          }),
        });

        // Create a Resource on the L1-A instance.
        await instances.l1A.storage.create(resource.selector, SQLITE_FIXTURE);

        // Propagate the Resource to the L2-A and L3-AA instances.
        await instances.l2A.storage.get(resource.selector);
        await instances.l3AA.storage.get(resource.selector);

        clear(context);

        try {
          // Test ------------------------------------------------------------------

          // Execute a read query on the target instance.
          await instances.l1A.storage.query<[{ 1: number }]>(resource.selector, {
            statements: ['SELECT 1'],
            transaction: 'DEFERRED',
            raw: false,
          });

          // Assert that a `ResourceQueryEvent` was emitted on
          // affected instances.
          expect(events.l1A.log.get('resource:query') ?? []).toHaveLength(1);
          expect(events.l2A.log.get('resource:query') ?? []).toHaveLength(0);
          expect(events.l2B.log.get('resource:query') ?? []).toHaveLength(0);
          expect(events.l3AA.log.get('resource:query') ?? []).toHaveLength(0);
          expect(events.l3AB.log.get('resource:query') ?? []).toHaveLength(0);
          expect(events.l3BA.log.get('resource:query') ?? []).toHaveLength(0);

          // Assert that all instances reflect the same state.
          for (const { binary } of await contents(context, resource.selector)) {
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

        const resource = new Resource({
          storage: instances.l1A.storage,
          selector: new Selector({
            type: 'database',
            id: crypto.randomUUID(),
          }),
        });

        // Create a Resource on the L1-A instance.
        await instances.l1A.storage.create(resource.selector, SQLITE_FIXTURE);

        // Propagate the Resource to the L2-A and L3-AA instances.
        await instances.l2A.storage.get(resource.selector);
        await instances.l3AA.storage.get(resource.selector);

        clear(context);

        try {
          // Test ------------------------------------------------------------------

          // Execute a read query on the target instance.
          await instances.l2A.storage.query<[{ 1: number }]>(resource.selector, {
            statements: ['SELECT 1'],
            transaction: 'DEFERRED',
            raw: false,
          });

          await sleep(ARTIFICIAL_DELAY);

          // Assert that a `ResourceQueryEvent` was emitted on
          // affected instances.
          expect(events.l1A.log.get('resource:query') ?? []).toHaveLength(0);
          expect(events.l2A.log.get('resource:query') ?? []).toHaveLength(1);
          expect(events.l2B.log.get('resource:query') ?? []).toHaveLength(0);
          expect(events.l3AA.log.get('resource:query') ?? []).toHaveLength(0);
          expect(events.l3AB.log.get('resource:query') ?? []).toHaveLength(0);
          expect(events.l3BA.log.get('resource:query') ?? []).toHaveLength(0);

          // Assert that all instances reflect the same state.
          for (const { binary } of await contents(context, resource.selector)) {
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

        const resource = new Resource({
          storage: instances.l1A.storage,
          selector: new Selector({
            type: 'database',
            id: crypto.randomUUID(),
          }),
        });

        // Create a Resource on the L1-A instance.
        await instances.l1A.storage.create(resource.selector, SQLITE_FIXTURE);

        // Propagate the Resource to the L2-A and L3-AA instances.
        await instances.l2A.storage.get(resource.selector);
        await instances.l3AA.storage.get(resource.selector);

        clear(context);

        try {
          // Test ------------------------------------------------------------------

          // Execute a read query on the target instance.
          await instances.l2B.storage.query<[{ 1: number }]>(resource.selector, {
            statements: ['SELECT 1'],
            transaction: 'DEFERRED',
            raw: false,
          });

          // Assert that a `ResourceQueryEvent` was emitted on
          // affected instances.
          expect(events.l1A.log.get('resource:query') ?? []).toHaveLength(1);
          expect(events.l2A.log.get('resource:query') ?? []).toHaveLength(0);
          expect(events.l2B.log.get('resource:query') ?? []).toHaveLength(1);
          expect(events.l3AA.log.get('resource:query') ?? []).toHaveLength(0);
          expect(events.l3AB.log.get('resource:query') ?? []).toHaveLength(0);
          expect(events.l3BA.log.get('resource:query') ?? []).toHaveLength(0);

          // Assert that all instances reflect the same state.
          for (const { binary } of await contents(context, resource.selector)) {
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

        const resource = new Resource({
          storage: instances.l1A.storage,
          selector: new Selector({
            type: 'database',
            id: crypto.randomUUID(),
          }),
        });

        // Create a Resource on the L1-A instance.
        await instances.l1A.storage.create(resource.selector, SQLITE_FIXTURE);

        // Propagate the Resource to the L2-A and L3-AA instances.
        await instances.l2A.storage.get(resource.selector);
        await instances.l3AA.storage.get(resource.selector);

        clear(context);

        try {
          // Test ------------------------------------------------------------------

          // Execute a read query on the target instance.
          await instances.l3AA.storage.query<[{ 1: number }]>(resource.selector, {
            statements: ['SELECT 1'],
            transaction: 'DEFERRED',
            raw: false,
          });

          // Assert that a `ResourceQueryEvent` was emitted on
          // affected instances.
          expect(events.l1A.log.get('resource:query') ?? []).toHaveLength(0);
          expect(events.l2A.log.get('resource:query') ?? []).toHaveLength(0);
          expect(events.l2B.log.get('resource:query') ?? []).toHaveLength(0);
          expect(events.l3AA.log.get('resource:query') ?? []).toHaveLength(1);
          expect(events.l3AB.log.get('resource:query') ?? []).toHaveLength(0);
          expect(events.l3BA.log.get('resource:query') ?? []).toHaveLength(0);

          // Assert that all instances reflect the same state.
          for (const { binary } of await contents(context, resource.selector)) {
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

        const resource = new Resource({
          storage: instances.l1A.storage,
          selector: new Selector({
            type: 'database',
            id: crypto.randomUUID(),
          }),
        });

        // Create a Resource on the L1-A instance.
        await instances.l1A.storage.create(resource.selector, SQLITE_FIXTURE);

        // Propagate the Resource to the L2-A and L3-AA instances.
        await instances.l2A.storage.get(resource.selector);
        await instances.l3AA.storage.get(resource.selector);

        clear(context);

        try {
          // Test ------------------------------------------------------------------

          // Execute a read query on the target instance.
          await instances.l3AB.storage.query<[{ 1: number }]>(resource.selector, {
            statements: ['SELECT 1'],
            transaction: 'DEFERRED',
            raw: false,
          });

          // Assert that a `ResourceQueryEvent` was emitted on
          // affected instances.
          expect(events.l1A.log.get('resource:query') ?? []).toHaveLength(0);
          expect(events.l2A.log.get('resource:query') ?? []).toHaveLength(1);
          expect(events.l2B.log.get('resource:query') ?? []).toHaveLength(0);
          expect(events.l3AA.log.get('resource:query') ?? []).toHaveLength(0);
          expect(events.l3AB.log.get('resource:query') ?? []).toHaveLength(1);
          expect(events.l3BA.log.get('resource:query') ?? []).toHaveLength(0);

          // Assert that all instances reflect the same state.
          for (const { binary } of await contents(context, resource.selector)) {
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

        const resource = new Resource({
          storage: instances.l1A.storage,
          selector: new Selector({
            type: 'database',
            id: crypto.randomUUID(),
          }),
        });

        // Create a Resource on the L1-A instance.
        await instances.l1A.storage.create(resource.selector, SQLITE_FIXTURE);

        // Propagate the Resource to the L2-A and L3-AA instances.
        await instances.l2A.storage.get(resource.selector);
        await instances.l3AA.storage.get(resource.selector);

        clear(context);

        try {
          // Test ------------------------------------------------------------------

          // Execute a read query on the target instance.
          await instances.l3BA.storage.query<[{ 1: number }]>(resource.selector, {
            statements: ['SELECT 1'],
            transaction: 'DEFERRED',
            raw: false,
          });

          // Assert that a `ResourceQueryEvent` was emitted on
          // affected instances.
          expect(events.l1A.log.get('resource:query') ?? []).toHaveLength(1);
          expect(events.l2A.log.get('resource:query') ?? []).toHaveLength(0);
          expect(events.l2B.log.get('resource:query') ?? []).toHaveLength(1);
          expect(events.l3AA.log.get('resource:query') ?? []).toHaveLength(0);
          expect(events.l3AB.log.get('resource:query') ?? []).toHaveLength(0);
          expect(events.l3BA.log.get('resource:query') ?? []).toHaveLength(1);

          // Assert that all instances reflect the same state.
          for (const { binary } of await contents(context, resource.selector)) {
            expect(binary).toEqual(SQLITE_FIXTURE);
          }
        } finally {
          await destroy();
        }
      });
    });

    describe('query(Selector, Query (write))', () => {
      test('L1-A', async () => {
        // Setup -----------------------------------------------------------------
        const context = await setup();
        const { instances, events, destroy } = context;

        const resource = new Resource({
          storage: instances.l1A.storage,
          selector: new Selector({
            type: 'database',
            id: crypto.randomUUID(),
          }),
        });

        // Create a Resource on the L1-A instance.
        await instances.l1A.storage.create(resource.selector, SQLITE_FIXTURE);

        // Propagate the Resource to the L2-A and L3-AA instances.
        await instances.l2A.storage.get(resource.selector);
        await instances.l3AA.storage.get(resource.selector);

        clear(context);

        try {
          // Test ------------------------------------------------------------------

          // Execute a write query on the target instance.
          await instances.l1A.storage.query(resource.selector, {
            statements: ['CREATE TABLE IF NOT EXISTS samples (sample TEXT);'],
            transaction: 'DEFERRED',
            raw: false,
          });

          // Wait for propagation to finish.
          await sleep(ARTIFICIAL_DELAY);

          // Assert that a `ResourceQueryEvent` was emitted on
          // affected instances.
          expect(events.l1A.log.get('resource:query') ?? []).toHaveLength(1);
          expect(events.l2A.log.get('resource:query') ?? []).toHaveLength(1);
          expect(events.l2B.log.get('resource:query') ?? []).toHaveLength(0);
          expect(events.l3AA.log.get('resource:query') ?? []).toHaveLength(1);
          expect(events.l3AB.log.get('resource:query') ?? []).toHaveLength(0);
          expect(events.l3BA.log.get('resource:query') ?? []).toHaveLength(0);

          // Assert that all instances reflect the same state.
          for (const binary of await contents(context, resource.selector)) {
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

        const resource = new Resource({
          storage: instances.l1A.storage,
          selector: new Selector({
            type: 'database',
            id: crypto.randomUUID(),
          }),
        });

        // Create a Resource on the L1-A instance.
        await instances.l1A.storage.create(resource.selector, SQLITE_FIXTURE);

        // Propagate the Resource to the L2-A and L3-AA instances.
        await instances.l2A.storage.get(resource.selector);
        await instances.l3AA.storage.get(resource.selector);

        clear(context);

        try {
          // Test ------------------------------------------------------------------

          // Execute a write query on the target instance.
          await instances.l2A.storage.query(resource.selector, {
            statements: ['CREATE TABLE IF NOT EXISTS samples (sample TEXT);'],
            transaction: 'DEFERRED',
            raw: false,
          });

          // Wait for propagation to finish.
          await sleep(ARTIFICIAL_DELAY);

          // Assert that a `ResourceQueryEvent` was emitted on
          // affected instances.
          expect(events.l1A.log.get('resource:query') ?? []).toHaveLength(1);
          expect(events.l2A.log.get('resource:query') ?? []).toHaveLength(1);
          expect(events.l2B.log.get('resource:query') ?? []).toHaveLength(0);
          expect(events.l3AA.log.get('resource:query') ?? []).toHaveLength(1);
          expect(events.l3AB.log.get('resource:query') ?? []).toHaveLength(0);
          expect(events.l3BA.log.get('resource:query') ?? []).toHaveLength(0);

          // Assert that all instances reflect the same state.
          for (const { binary } of await contents(context, resource.selector)) {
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

        const resource = new Resource({
          storage: instances.l1A.storage,
          selector: new Selector({
            type: 'database',
            id: crypto.randomUUID(),
          }),
        });

        // Create a Resource on the L1-A instance.
        await instances.l1A.storage.create(resource.selector, SQLITE_FIXTURE);

        // Propagate the Resource to the L2-A and L3-AA instances.
        await instances.l2A.storage.get(resource.selector);
        await instances.l3AA.storage.get(resource.selector);

        clear(context);

        try {
          // Test ------------------------------------------------------------------

          // Execute a write query on the target instance.
          await instances.l2B.storage.query(resource.selector, {
            statements: ['CREATE TABLE IF NOT EXISTS samples (sample TEXT);'],
            transaction: 'DEFERRED',
            raw: false,
          });

          await sleep(ARTIFICIAL_DELAY);

          // Assert that a `ResourceQueryEvent` was emitted on
          // affected instances.
          expect(events.l1A.log.get('resource:query') ?? []).toHaveLength(1);
          expect(events.l2A.log.get('resource:query') ?? []).toHaveLength(1);
          expect(events.l2B.log.get('resource:query') ?? []).toHaveLength(1);
          expect(events.l3AA.log.get('resource:query') ?? []).toHaveLength(1);
          expect(events.l3AB.log.get('resource:query') ?? []).toHaveLength(0);
          expect(events.l3BA.log.get('resource:query') ?? []).toHaveLength(0);

          // Assert that all instances reflect the same state.
          for (const { binary } of await contents(context, resource.selector)) {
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

        const resource = new Resource({
          storage: instances.l1A.storage,
          selector: new Selector({
            type: 'database',
            id: crypto.randomUUID(),
          }),
        });

        // Create a Resource on the L1-A instance.
        await instances.l1A.storage.create(resource.selector, SQLITE_FIXTURE);

        // Propagate the Resource to the L2-A and L3-AA instances.
        await instances.l2A.storage.get(resource.selector);
        await instances.l3AA.storage.get(resource.selector);

        clear(context);

        try {
          // Test ------------------------------------------------------------------

          // Execute a write query on the target instance.
          await instances.l3AA.storage.query(resource.selector, {
            statements: ['CREATE TABLE IF NOT EXISTS samples (sample TEXT);'],
            transaction: 'DEFERRED',
            raw: false,
          });

          await sleep(ARTIFICIAL_DELAY);

          // Assert that a `ResourceQueryEvent` was emitted on
          // affected instances.
          expect(events.l1A.log.get('resource:query') ?? []).toHaveLength(1);
          expect(events.l2A.log.get('resource:query') ?? []).toHaveLength(1);
          expect(events.l2B.log.get('resource:query') ?? []).toHaveLength(0);
          expect(events.l3AA.log.get('resource:query') ?? []).toHaveLength(1);
          expect(events.l3AB.log.get('resource:query') ?? []).toHaveLength(0);
          expect(events.l3BA.log.get('resource:query') ?? []).toHaveLength(0);

          // Assert that all instances reflect the same state.
          for (const { binary } of await contents(context, resource.selector)) {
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

        const resource = new Resource({
          storage: instances.l1A.storage,
          selector: new Selector({
            type: 'database',
            id: crypto.randomUUID(),
          }),
        });

        // Create a Resource on the L1-A instance.
        await instances.l1A.storage.create(resource.selector, SQLITE_FIXTURE);

        // Propagate the Resource to the L2-A and L3-AA instances.
        await instances.l2A.storage.get(resource.selector);
        await instances.l3AA.storage.get(resource.selector);

        clear(context);

        try {
          // Test ------------------------------------------------------------------

          // Execute a write query on the target instance.
          await instances.l3AB.storage.query(resource.selector, {
            statements: ['CREATE TABLE IF NOT EXISTS samples (sample TEXT);'],
            transaction: 'DEFERRED',
            raw: false,
          });

          await sleep(ARTIFICIAL_DELAY);

          // Assert that a `ResourceQueryEvent` was emitted on
          // affected instances.
          expect(events.l1A.log.get('resource:query') ?? []).toHaveLength(1);
          expect(events.l2A.log.get('resource:query') ?? []).toHaveLength(1);
          expect(events.l2B.log.get('resource:query') ?? []).toHaveLength(0);
          expect(events.l3AA.log.get('resource:query') ?? []).toHaveLength(1);
          expect(events.l3AB.log.get('resource:query') ?? []).toHaveLength(1);
          expect(events.l3BA.log.get('resource:query') ?? []).toHaveLength(0);

          // Assert that all instances reflect the same state.
          for (const { binary } of await contents(context, resource.selector)) {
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

        const resource = new Resource({
          storage: instances.l1A.storage,
          selector: new Selector({
            type: 'database',
            id: crypto.randomUUID(),
          }),
        });

        // Create a Resource on the L1-A instance.
        await instances.l1A.storage.create(resource.selector, SQLITE_FIXTURE);

        // Propagate the Resource to the L2-A and L3-AA instances.
        await instances.l2A.storage.get(resource.selector);
        await instances.l3AA.storage.get(resource.selector);

        clear(context);

        try {
          // Test ------------------------------------------------------------------

          // Execute a write query on the target instance.
          await instances.l3BA.storage.query(resource.selector, {
            statements: ['CREATE TABLE IF NOT EXISTS samples (sample TEXT);'],
            transaction: 'DEFERRED',
            raw: false,
          });

          await sleep(ARTIFICIAL_DELAY);

          // Assert that a `ResourceQueryEvent` was emitted on
          // affected instances.
          expect(events.l1A.log.get('resource:query') ?? []).toHaveLength(1);
          expect(events.l2A.log.get('resource:query') ?? []).toHaveLength(1);
          expect(events.l2B.log.get('resource:query') ?? []).toHaveLength(1);
          expect(events.l3AA.log.get('resource:query') ?? []).toHaveLength(1);
          expect(events.l3AB.log.get('resource:query') ?? []).toHaveLength(0);
          expect(events.l3BA.log.get('resource:query') ?? []).toHaveLength(1);

          // Assert that all instances reflect the same state.
          for (const { binary } of await contents(context, resource.selector)) {
            expect(binary).not.toEqual(SQLITE_FIXTURE);
          }
        } finally {
          await destroy();
        }
      });
    });
  });
});
