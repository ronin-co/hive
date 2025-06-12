import { describe, expect, test } from 'bun:test';
import { Resource, SQLITE_FIXTURE } from '@sqlite-engine/sdk';
import { sleep } from 'bun';
import { Selector } from 'sqlite-engine';
import { ARTIFICIAL_DELAY, clear, setup } from './lib/util.ts';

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
    describe('delete(Selector)', () => {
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

          // Delete the Resource on the target instance.
          await instances.l1A.storage.delete(resource.selector);

          // Wait for propagation to complete.
          await sleep(ARTIFICIAL_DELAY);

          // Assert that a `StorageDeleteEvent` was emitted on
          // affected instances.
          expect(events.l1A.log.get('storage:delete') ?? []).toHaveLength(1);
          expect(events.l2A.log.get('storage:delete') ?? []).toHaveLength(1);
          expect(events.l2B.log.get('storage:delete') ?? []).toHaveLength(0);
          expect(events.l3AA.log.get('storage:delete') ?? []).toHaveLength(1);
          expect(events.l3AB.log.get('storage:delete') ?? []).toHaveLength(0);
          expect(events.l3BA.log.get('storage:delete') ?? []).toHaveLength(0);

          // Assert that all instances reflect the same state.
          for (const instance of Object.values(context.instances)) {
            expect(await instance.storage.has(resource.selector)).toBe(false);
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

          // Delete the Resource on the target instance.
          await instances.l2A.storage.delete(resource.selector);

          // Wait for propagation to complete.
          await sleep(ARTIFICIAL_DELAY);

          // Assert that a `StorageDeleteEvent` was emitted on
          // affected instances.
          expect(events.l1A.log.get('storage:delete') ?? []).toHaveLength(1);
          expect(events.l2A.log.get('storage:delete') ?? []).toHaveLength(1);
          expect(events.l2B.log.get('storage:delete') ?? []).toHaveLength(0);
          expect(events.l3AA.log.get('storage:delete') ?? []).toHaveLength(1);
          expect(events.l3AB.log.get('storage:delete') ?? []).toHaveLength(0);
          expect(events.l3BA.log.get('storage:delete') ?? []).toHaveLength(0);

          // Assert that all instances reflect the same state.
          for (const instance of Object.values(context.instances)) {
            expect(await instance.storage.has(resource.selector)).toBe(false);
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

          // Delete the Resource on the target instance.
          await instances.l2B.storage.delete(resource.selector);

          // Wait for propagation to complete.
          await sleep(ARTIFICIAL_DELAY);

          // Assert that a `StorageDeleteEvent` was emitted on
          // affected instances.
          expect(events.l1A.log.get('storage:delete') ?? []).toHaveLength(1);
          expect(events.l2A.log.get('storage:delete') ?? []).toHaveLength(1);
          expect(events.l2B.log.get('storage:delete') ?? []).toHaveLength(1);
          expect(events.l3AA.log.get('storage:delete') ?? []).toHaveLength(1);
          expect(events.l3AB.log.get('storage:delete') ?? []).toHaveLength(0);
          expect(events.l3BA.log.get('storage:delete') ?? []).toHaveLength(0);

          // Assert that all instances reflect the same state.
          for (const instance of Object.values(context.instances)) {
            expect(await instance.storage.has(resource.selector)).toBe(false);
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

          // Delete the Resource on the target instance.
          await instances.l3AA.storage.delete(resource.selector);

          // Wait for propagation to complete.
          await sleep(ARTIFICIAL_DELAY);

          // Assert that a `StorageDeleteEvent` was emitted on
          // affected instances.
          expect(events.l1A.log.get('storage:delete') ?? []).toHaveLength(1);
          expect(events.l2A.log.get('storage:delete') ?? []).toHaveLength(1);
          expect(events.l2B.log.get('storage:delete') ?? []).toHaveLength(0);
          expect(events.l3AA.log.get('storage:delete') ?? []).toHaveLength(1);
          expect(events.l3AB.log.get('storage:delete') ?? []).toHaveLength(0);
          expect(events.l3BA.log.get('storage:delete') ?? []).toHaveLength(0);

          // Assert that all instances reflect the same state.
          for (const instance of Object.values(context.instances)) {
            expect(await instance.storage.has(resource.selector)).toBe(false);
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

          // Delete the Resource on the target instance.
          await instances.l3AB.storage.delete(resource.selector);

          // Wait for propagation to complete.
          await sleep(ARTIFICIAL_DELAY);

          // Assert that a `StorageDeleteEvent` was emitted on
          // affected instances.
          expect(events.l1A.log.get('storage:delete') ?? []).toHaveLength(1);
          expect(events.l2A.log.get('storage:delete') ?? []).toHaveLength(1);
          expect(events.l2B.log.get('storage:delete') ?? []).toHaveLength(0);
          expect(events.l3AA.log.get('storage:delete') ?? []).toHaveLength(1);
          expect(events.l3AB.log.get('storage:delete') ?? []).toHaveLength(1);
          expect(events.l3BA.log.get('storage:delete') ?? []).toHaveLength(0);

          // Assert that all instances reflect the same state.
          for (const instance of Object.values(context.instances)) {
            expect(await instance.storage.has(resource.selector)).toBe(false);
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

          // Delete the Resource on the target instance.
          await instances.l3BA.storage.delete(resource.selector);

          // Wait for propagation to complete.
          await sleep(ARTIFICIAL_DELAY);

          // Assert that a `StorageDeleteEvent` was emitted on
          // affected instances.
          expect(events.l1A.log.get('storage:delete') ?? []).toHaveLength(1);
          expect(events.l2A.log.get('storage:delete') ?? []).toHaveLength(1);
          expect(events.l2B.log.get('storage:delete') ?? []).toHaveLength(1);
          expect(events.l3AA.log.get('storage:delete') ?? []).toHaveLength(1);
          expect(events.l3AB.log.get('storage:delete') ?? []).toHaveLength(0);
          expect(events.l3BA.log.get('storage:delete') ?? []).toHaveLength(1);

          // Assert that all instances reflect the same state.
          for (const instance of Object.values(context.instances)) {
            expect(await instance.storage.has(resource.selector)).toBe(false);
          }
        } finally {
          await destroy();
        }
      });
    });
  });
});
