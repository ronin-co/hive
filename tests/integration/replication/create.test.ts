import { describe, expect, test } from 'bun:test';
import { Selector, StorageCreateEvent } from '@sqlite-engine/sdk';
import { sleep } from 'bun';
import { ARTIFICAL_DELAY, SQLITE_SAMPLE_FIXTURE } from '../../utils/index.ts';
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
  describe('create resource', () => {
    test('on primary instance', async () => {
      const { primary, proxy, replica, destroy } = await prepare();

      const events = {
        primary: new Array<StorageCreateEvent>(),
        proxy: new Array<StorageCreateEvent>(),
        replica: new Array<StorageCreateEvent>(),
      };

      primary.events.on(StorageCreateEvent.type, (event) => events.primary.push(event));
      proxy.events.on(StorageCreateEvent.type, (event) => events.proxy.push(event));
      replica.events.on(StorageCreateEvent.type, (event) => events.replica.push(event));

      // Test ------------------------------------------------------------------

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // 1. Assert that creating a Resource resolves.
      await primary.create(selector);

      await sleep(ARTIFICAL_DELAY);

      // Assert that a `StorageCreateEvent` event was emitted on all
      // affected instances.
      expect(events.primary.shift()).toBeInstanceOf(StorageCreateEvent);
      expect(events.proxy.shift()).toBeUndefined();
      expect(events.replica.shift()).toBeUndefined();

      // Assert that no other events were emitted on any instance.
      expect(events.primary.length).toBe(0);
      expect(events.proxy.length).toBe(0);
      expect(events.replica.length).toBe(0);

      await destroy();
    });

    test('on primary instance (with contents)', async () => {
      const { primary, proxy, replica, destroy } = await prepare();

      const events = {
        primary: new Array<StorageCreateEvent>(),
        proxy: new Array<StorageCreateEvent>(),
        replica: new Array<StorageCreateEvent>(),
      };

      primary.events.on(StorageCreateEvent.type, (event) => events.primary.push(event));
      proxy.events.on(StorageCreateEvent.type, (event) => events.proxy.push(event));
      replica.events.on(StorageCreateEvent.type, (event) => events.replica.push(event));

      // Test ------------------------------------------------------------------

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // 1. Assert that creating a Resource resolves.
      await primary.create(selector, {
        contents: SQLITE_SAMPLE_FIXTURE,
      });

      await sleep(ARTIFICAL_DELAY);

      // Assert that a `StorageCreateEvent` event was emitted on all
      // affected instances.
      expect(events.primary.shift()).toBeInstanceOf(StorageCreateEvent);
      expect(events.proxy.shift()).toBeUndefined();
      expect(events.replica.shift()).toBeUndefined();

      // Assert that the contents of the Resource are correct.
      const primaryResourceContents = await primary
        .get(selector)
        .then((resource) => resource.getContents());

      const proxyResourceContents = await proxy
        .get(selector)
        .then((resource) => resource.getContents());

      const replicaResourceContents = await replica
        .get(selector)
        .then((resource) => resource.getContents());

      expect(primaryResourceContents).toEqual(SQLITE_SAMPLE_FIXTURE);
      expect(proxyResourceContents).toEqual(SQLITE_SAMPLE_FIXTURE);
      expect(replicaResourceContents).toEqual(SQLITE_SAMPLE_FIXTURE);

      // Assert that no other events were emitted on any instance.
      expect(events.primary.length).toBe(0);
      expect(events.proxy.length).toBe(0);
      expect(events.replica.length).toBe(0);

      await destroy();
    });

    test('on proxy instance', async () => {
      const { primary, proxy, replica, destroy } = await prepare();

      const events = {
        primary: new Array<StorageCreateEvent>(),
        proxy: new Array<StorageCreateEvent>(),
        replica: new Array<StorageCreateEvent>(),
      };

      primary.events.on(StorageCreateEvent.type, (event) => events.primary.push(event));
      proxy.events.on(StorageCreateEvent.type, (event) => events.proxy.push(event));
      replica.events.on(StorageCreateEvent.type, (event) => events.replica.push(event));

      // Test ------------------------------------------------------------------

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // 1. Assert that creating a Resource resolves.
      await proxy.create(selector);

      await sleep(ARTIFICAL_DELAY);

      // Assert that a `StorageCreateEvent` event was emitted on all
      // affected instances.
      expect(events.primary.shift()).toBeInstanceOf(StorageCreateEvent);
      expect(events.proxy.shift()).toBeInstanceOf(StorageCreateEvent);
      expect(events.replica.shift()).toBeUndefined();

      // Assert that no other events were emitted on any instance.
      expect(events.primary.length).toBe(0);
      expect(events.proxy.length).toBe(0);
      expect(events.replica.length).toBe(0);

      await destroy();
    });

    test('on proxy instance (with contents)', async () => {
      const { primary, proxy, replica, destroy } = await prepare();

      const events = {
        primary: new Array<StorageCreateEvent>(),
        proxy: new Array<StorageCreateEvent>(),
        replica: new Array<StorageCreateEvent>(),
      };

      primary.events.on(StorageCreateEvent.type, (event) => events.primary.push(event));
      proxy.events.on(StorageCreateEvent.type, (event) => events.proxy.push(event));
      replica.events.on(StorageCreateEvent.type, (event) => events.replica.push(event));

      // Test ------------------------------------------------------------------

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // 1. Assert that creating a Resource resolves.
      await proxy.create(selector, {
        contents: SQLITE_SAMPLE_FIXTURE,
      });

      await sleep(ARTIFICAL_DELAY);

      // Assert that a `StorageCreateEvent` event was emitted on all
      // affected instances.
      expect(events.primary.shift()).toBeInstanceOf(StorageCreateEvent);
      expect(events.proxy.shift()).toBeInstanceOf(StorageCreateEvent);
      expect(events.replica.shift()).toBeUndefined();

      // Assert that the contents of the Resource are correct.
      const primaryResourceContents = await primary
        .get(selector)
        .then((resource) => resource.getContents());

      const proxyResourceContents = await proxy
        .get(selector)
        .then((resource) => resource.getContents());

      const replicaResourceContents = await replica
        .get(selector)
        .then((resource) => resource.getContents());

      expect(primaryResourceContents).toEqual(SQLITE_SAMPLE_FIXTURE);
      expect(proxyResourceContents).toEqual(SQLITE_SAMPLE_FIXTURE);
      expect(replicaResourceContents).toEqual(SQLITE_SAMPLE_FIXTURE);

      // Assert that no other events were emitted on any instance.
      expect(events.primary.length).toBe(0);
      expect(events.proxy.length).toBe(0);
      expect(events.replica.length).toBe(0);

      await destroy();
    });

    test('on replica instance', async () => {
      const { primary, proxy, replica, destroy } = await prepare();

      const events = {
        primary: new Array<StorageCreateEvent>(),
        proxy: new Array<StorageCreateEvent>(),
        replica: new Array<StorageCreateEvent>(),
      };

      primary.events.on(StorageCreateEvent.type, (event) => events.primary.push(event));
      proxy.events.on(StorageCreateEvent.type, (event) => events.proxy.push(event));
      replica.events.on(StorageCreateEvent.type, (event) => events.replica.push(event));

      // Test ------------------------------------------------------------------

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // 1. Assert that creating a Resource resolves.
      await replica.create(selector);

      await sleep(ARTIFICAL_DELAY);

      // Assert that a `StorageCreateEvent` event was emitted on all
      // affected instances.
      expect(events.primary.shift()).toBeInstanceOf(StorageCreateEvent);
      expect(events.proxy.shift()).toBeInstanceOf(StorageCreateEvent);
      expect(events.replica.shift()).toBeInstanceOf(StorageCreateEvent);

      // Assert that no other events were emitted on any instance.
      expect(events.primary.length).toBe(0);
      expect(events.proxy.length).toBe(0);
      expect(events.replica.length).toBe(0);

      await destroy();
    });

    test('on replica instance (with contents)', async () => {
      const { primary, proxy, replica, destroy } = await prepare();

      const events = {
        primary: new Array<StorageCreateEvent>(),
        proxy: new Array<StorageCreateEvent>(),
        replica: new Array<StorageCreateEvent>(),
      };

      primary.events.on(StorageCreateEvent.type, (event) => events.primary.push(event));
      proxy.events.on(StorageCreateEvent.type, (event) => events.proxy.push(event));
      replica.events.on(StorageCreateEvent.type, (event) => events.replica.push(event));

      // Test ------------------------------------------------------------------

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // 1. Assert that creating a Resource resolves.
      await replica.create(selector, {
        contents: SQLITE_SAMPLE_FIXTURE,
      });

      await sleep(ARTIFICAL_DELAY);

      // Assert that a `StorageCreateEvent` event was emitted on all
      // affected instances.
      expect(events.primary.shift()).toBeInstanceOf(StorageCreateEvent);
      expect(events.proxy.shift()).toBeInstanceOf(StorageCreateEvent);
      expect(events.replica.shift()).toBeInstanceOf(StorageCreateEvent);

      // Assert that the contents of the Resource are correct.
      const primaryResourceContents = await primary
        .get(selector)
        .then((resource) => resource.getContents());

      const proxyResourceContents = await proxy
        .get(selector)
        .then((resource) => resource.getContents());

      const replicaResourceContents = await replica
        .get(selector)
        .then((resource) => resource.getContents());

      expect(primaryResourceContents).toEqual(SQLITE_SAMPLE_FIXTURE);
      expect(proxyResourceContents).toEqual(SQLITE_SAMPLE_FIXTURE);
      expect(replicaResourceContents).toEqual(SQLITE_SAMPLE_FIXTURE);

      // Assert that no other events were emitted on any instance.
      expect(events.primary.length).toBe(0);
      expect(events.proxy.length).toBe(0);
      expect(events.replica.length).toBe(0);

      await destroy();
    });
  });
});
