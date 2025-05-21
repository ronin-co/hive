import { describe, expect, test } from 'bun:test';
import { ResourceNotFoundError, StorageDeleteEvent } from '@sqlite-engine/sdk';
import { sleep } from 'bun';
import { ARTIFICAL_DELAY } from '../../utils/index.ts';
import { prepare } from '../../utils/lib/stack.ts';

/**
 * The following tests resemble a common production setup where multiple Engine
 * instances are orchestrated in the following hierarchy:
 *
 * 1. A leader instance, at the top of the hierarchy. It acts as the source
 *    of truth and is responsible for persisting data in e.g. S3.
 *
 * 2. A dual role instance, which is a follower of the leader instance but also
 *    acts as a leader to other instances connected to it, much like a proxy or
 *    caching layer, enabling faster reads.
 *
 * 3. A follower instance, at the bottom of the hierarchy.
 */

describe('replication', () => {
  describe('delete database', () => {
    test('on primary instance', async () => {
      const { primary, proxy, replica, destroy } = await prepare();

      const events = {
        primary: new Array<StorageDeleteEvent>(),
        proxy: new Array<StorageDeleteEvent>(),
        replica: new Array<StorageDeleteEvent>(),
      };

      primary.events.on(StorageDeleteEvent.type, (event) => events.primary.push(event));
      proxy.events.on(StorageDeleteEvent.type, (event) => events.proxy.push(event));
      replica.events.on(StorageDeleteEvent.type, (event) => events.replica.push(event));

      const db = await primary.create({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await primary.get({ type: 'database', id: db.id });
      await proxy.get({ type: 'database', id: db.id });
      await replica.get({ type: 'database', id: db.id });

      // Test ------------------------------------------------------------------

      // 1. Assert that deleting the Database resolves.
      await primary.delete({ type: 'database', id: db.id });

      await sleep(ARTIFICAL_DELAY);

      // Assert that a `StorageDeleteEvent` event was emitted on all
      // affected instances.
      expect(events.primary.shift()).toBeInstanceOf(StorageDeleteEvent);
      expect(events.proxy.shift()).toBeInstanceOf(StorageDeleteEvent);
      expect(events.replica.shift()).toBeInstanceOf(StorageDeleteEvent);

      // Assert that the Database is no longer available on any instance.
      expect(primary.get({ type: 'database', id: db.id })).rejects.toThrow(
        ResourceNotFoundError,
      );

      expect(proxy.get({ type: 'database', id: db.id })).rejects.toThrow(
        ResourceNotFoundError,
      );

      expect(replica.get({ type: 'database', id: db.id })).rejects.toThrow(
        ResourceNotFoundError,
      );

      // Assert that deleting a non-existent Database throws a
      // `ResourceNotFoundError`.
      expect(primary.delete({ type: 'database', id: db.id })).rejects.toThrow(
        ResourceNotFoundError,
      );

      // Assert that no other events were emitted on any instance.
      expect(events.primary.length).toBe(0);
      expect(events.proxy.length).toBe(0);
      expect(events.replica.length).toBe(0);

      await destroy();
    });

    test('on proxy instance', async () => {
      const { primary, proxy, replica, destroy } = await prepare();

      const events = {
        primary: new Array<StorageDeleteEvent>(),
        proxy: new Array<StorageDeleteEvent>(),
        replica: new Array<StorageDeleteEvent>(),
      };

      primary.events.on(StorageDeleteEvent.type, (event) => events.primary.push(event));
      proxy.events.on(StorageDeleteEvent.type, (event) => events.proxy.push(event));
      replica.events.on(StorageDeleteEvent.type, (event) => events.replica.push(event));

      const db = await proxy.create({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await primary.get({ type: 'database', id: db.id });
      await proxy.get({ type: 'database', id: db.id });
      await replica.get({ type: 'database', id: db.id });

      // Test ------------------------------------------------------------------

      // 1. Assert that deleting the Database resolves.
      await proxy.delete({ type: 'database', id: db.id });

      await sleep(ARTIFICAL_DELAY);

      // Assert that a `StorageDeleteEvent` event was emitted on all
      // affected instances.
      expect(events.primary.shift()).toBeInstanceOf(StorageDeleteEvent);
      expect(events.proxy.shift()).toBeInstanceOf(StorageDeleteEvent);
      expect(events.replica.shift()).toBeInstanceOf(StorageDeleteEvent);

      // Assert that the Database is no longer available on any instance.
      expect(primary.get({ type: 'database', id: db.id })).rejects.toThrow(
        ResourceNotFoundError,
      );

      expect(proxy.get({ type: 'database', id: db.id })).rejects.toThrow(
        ResourceNotFoundError,
      );

      expect(replica.get({ type: 'database', id: db.id })).rejects.toThrow(
        ResourceNotFoundError,
      );

      // Assert that deleting a non-existent Database throws a
      // `ResourceNotFoundError`.
      expect(proxy.delete({ type: 'database', id: db.id })).rejects.toThrow(
        ResourceNotFoundError,
      );

      // Assert that no other events were emitted on any instance.
      expect(events.primary.length).toBe(0);
      expect(events.proxy.length).toBe(0);
      expect(events.replica.length).toBe(0);

      await destroy();
    });

    test('on replica instance', async () => {
      const { primary, proxy, replica, destroy } = await prepare();

      const events = {
        primary: new Array<StorageDeleteEvent>(),
        proxy: new Array<StorageDeleteEvent>(),
        replica: new Array<StorageDeleteEvent>(),
      };

      primary.events.on(StorageDeleteEvent.type, (event) => events.primary.push(event));
      proxy.events.on(StorageDeleteEvent.type, (event) => events.proxy.push(event));
      replica.events.on(StorageDeleteEvent.type, (event) => events.replica.push(event));

      const db = await replica.create({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await primary.get({ type: 'database', id: db.id });
      await proxy.get({ type: 'database', id: db.id });
      await replica.get({ type: 'database', id: db.id });

      // Test ------------------------------------------------------------------

      // 1. Assert that deleting the Database resolves.
      await replica.delete({ type: 'database', id: db.id });

      await sleep(ARTIFICAL_DELAY);

      // Assert that a `StorageDeleteEvent` event was emitted on all
      // affected instances.
      expect(events.primary.shift()).toBeInstanceOf(StorageDeleteEvent);
      expect(events.proxy.shift()).toBeInstanceOf(StorageDeleteEvent);
      expect(events.replica.shift()).toBeInstanceOf(StorageDeleteEvent);

      // Assert that the Database is no longer available on any instance.
      expect(primary.get({ type: 'database', id: db.id })).rejects.toThrow(
        ResourceNotFoundError,
      );

      expect(proxy.get({ type: 'database', id: db.id })).rejects.toThrow(
        ResourceNotFoundError,
      );

      expect(replica.get({ type: 'database', id: db.id })).rejects.toThrow(
        ResourceNotFoundError,
      );

      // Assert that deleting a non-existent Database throws a
      // `ResourceNotFoundError`.
      expect(replica.delete({ type: 'database', id: db.id })).rejects.toThrow(
        ResourceNotFoundError,
      );

      // Assert that no other events were emitted on any instance.
      expect(events.primary.length).toBe(0);
      expect(events.proxy.length).toBe(0);
      expect(events.replica.length).toBe(0);

      await destroy();
    });
  });
});
