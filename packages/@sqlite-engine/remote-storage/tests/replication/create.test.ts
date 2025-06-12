import { describe, expect, test } from 'bun:test';
import { Resource, SQLITE_FIXTURE } from '@sqlite-engine/sdk';
import { Selector } from 'sqlite-engine';
import { clear, setup } from './lib/util.ts';

describe('RemoteStorage', () => {
  describe('replication', () => {
    describe('create(Selector, ByteStream)', () => {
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

        clear(context);

        try {
          // Test ------------------------------------------------------------------

          // Create a Resource on the target instance.
          await instances.l1A.storage.create(resource.selector, SQLITE_FIXTURE);

          // Assert that a `StorageCreateEvent` was emitted on
          // affected instances.
          expect(events.l1A.log.get('storage:create') ?? []).toHaveLength(1);
          expect(events.l2A.log.get('storage:create') ?? []).toHaveLength(0);
          expect(events.l2B.log.get('storage:create') ?? []).toHaveLength(0);
          expect(events.l3AA.log.get('storage:create') ?? []).toHaveLength(0);
          expect(events.l3AB.log.get('storage:create') ?? []).toHaveLength(0);
          expect(events.l3BA.log.get('storage:create') ?? []).toHaveLength(0);

          // Assert that all instances reflect the same state.
          for (const instance of Object.values(context.instances)) {
            expect(await instance.storage.has(resource.selector)).toBe(true);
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

        clear(context);

        try {
          // Test ------------------------------------------------------------------

          // Create a Resource on the target instance.
          await instances.l2A.storage.create(resource.selector, SQLITE_FIXTURE);

          // Assert that a `StorageCreateEvent` was emitted on
          // affected instances.
          expect(events.l1A.log.get('storage:create') ?? []).toHaveLength(1);
          expect(events.l2A.log.get('storage:create') ?? []).toHaveLength(1);
          expect(events.l2B.log.get('storage:create') ?? []).toHaveLength(0);
          expect(events.l3AA.log.get('storage:create') ?? []).toHaveLength(0);
          expect(events.l3AB.log.get('storage:create') ?? []).toHaveLength(0);
          expect(events.l3BA.log.get('storage:create') ?? []).toHaveLength(0);

          // Assert that all instances reflect the same state.
          for (const instance of Object.values(context.instances)) {
            expect(await instance.storage.has(resource.selector)).toBe(true);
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

        clear(context);

        try {
          // Test ------------------------------------------------------------------

          // Create a Resource on the target instance.
          await instances.l2B.storage.create(resource.selector, SQLITE_FIXTURE);

          // Assert that a `StorageCreateEvent` was emitted on
          // affected instances.
          expect(events.l1A.log.get('storage:create') ?? []).toHaveLength(1);
          expect(events.l2A.log.get('storage:create') ?? []).toHaveLength(0);
          expect(events.l2B.log.get('storage:create') ?? []).toHaveLength(1);
          expect(events.l3AA.log.get('storage:create') ?? []).toHaveLength(0);
          expect(events.l3AB.log.get('storage:create') ?? []).toHaveLength(0);
          expect(events.l3BA.log.get('storage:create') ?? []).toHaveLength(0);

          // Assert that all instances reflect the same state.
          for (const instance of Object.values(context.instances)) {
            expect(await instance.storage.has(resource.selector)).toBe(true);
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

        clear(context);

        try {
          // Test ------------------------------------------------------------------

          // Create a Resource on the target instance.
          await instances.l3AA.storage.create(resource.selector, SQLITE_FIXTURE);

          // Assert that a `StorageCreateEvent` was emitted on
          // affected instances.
          expect(events.l1A.log.get('storage:create') ?? []).toHaveLength(1);
          expect(events.l2A.log.get('storage:create') ?? []).toHaveLength(1);
          expect(events.l2B.log.get('storage:create') ?? []).toHaveLength(0);
          expect(events.l3AA.log.get('storage:create') ?? []).toHaveLength(1);
          expect(events.l3AB.log.get('storage:create') ?? []).toHaveLength(0);
          expect(events.l3BA.log.get('storage:create') ?? []).toHaveLength(0);

          // Assert that all instances reflect the same state.
          for (const instance of Object.values(context.instances)) {
            expect(await instance.storage.has(resource.selector)).toBe(true);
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

        clear(context);

        try {
          // Test ------------------------------------------------------------------

          // Create a Resource on the target instance.
          await instances.l3AB.storage.create(resource.selector, SQLITE_FIXTURE);

          // Assert that a `StorageCreateEvent` was emitted on
          // affected instances.
          expect(events.l1A.log.get('storage:create') ?? []).toHaveLength(1);
          expect(events.l2A.log.get('storage:create') ?? []).toHaveLength(1);
          expect(events.l2B.log.get('storage:create') ?? []).toHaveLength(0);
          expect(events.l3AA.log.get('storage:create') ?? []).toHaveLength(0);
          expect(events.l3AB.log.get('storage:create') ?? []).toHaveLength(1);
          expect(events.l3BA.log.get('storage:create') ?? []).toHaveLength(0);

          // Assert that all instances reflect the same state.
          for (const instance of Object.values(context.instances)) {
            expect(await instance.storage.has(resource.selector)).toBe(true);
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

        clear(context);

        try {
          // Test ------------------------------------------------------------------

          // Create a Resource on the target instance.
          await instances.l3BA.storage.create(resource.selector, SQLITE_FIXTURE);

          // Assert that a `StorageCreateEvent` was emitted on
          // affected instances.
          expect(events.l1A.log.get('storage:create') ?? []).toHaveLength(1);
          expect(events.l2A.log.get('storage:create') ?? []).toHaveLength(0);
          expect(events.l2B.log.get('storage:create') ?? []).toHaveLength(1);
          expect(events.l3AA.log.get('storage:create') ?? []).toHaveLength(0);
          expect(events.l3AB.log.get('storage:create') ?? []).toHaveLength(0);
          expect(events.l3BA.log.get('storage:create') ?? []).toHaveLength(1);

          // Assert that all instances reflect the same state.
          for (const instance of Object.values(context.instances)) {
            expect(await instance.storage.has(resource.selector)).toBe(true);
          }
        } finally {
          await destroy();
        }
      });
    });
  });
});
