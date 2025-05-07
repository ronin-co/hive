import { describe, expect, test } from 'bun:test';
import { StorageCreateEvent } from '@sqlite-engine/sdk';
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
  describe('create database, snapshot and branch', () => {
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

      // 1. Assert that creating a Database resolves.
      const db = await primary.create({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await sleep(ARTIFICAL_DELAY);

      // Assert that a `StorageCreateEvent` event was emitted on all
      // affected instances.
      expect(events.primary.shift()).toBeInstanceOf(StorageCreateEvent);
      expect(events.proxy.shift()).toBeUndefined();
      expect(events.replica.shift()).toBeUndefined();

      // 2. Assert that creating a Snapshot resolves.
      await primary.create({
        type: 'snapshot',
        id: crypto.randomUUID(),
        database: {
          id: db.id,
        },
      });

      await sleep(ARTIFICAL_DELAY);

      // Assert that a `StorageCreateEvent` event was emitted on all
      // affected instances.
      expect(events.primary.shift()).toBeInstanceOf(StorageCreateEvent);
      expect(events.proxy.shift()).toBeUndefined();
      expect(events.replica.shift()).toBeUndefined();

      // 3. Assert that creating a Branch resolves.
      await primary.create({
        type: 'branch',
        id: crypto.randomUUID(),
        database: {
          id: db.id,
        },
      });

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

      // 1. Assert that creating a Database resolves.
      const db = await primary.create(
        {
          type: 'database',
          id: crypto.randomUUID(),
        },
        {
          contents: SQLITE_SAMPLE_FIXTURE,
        },
      );

      await sleep(ARTIFICAL_DELAY);

      // Assert that a `StorageCreateEvent` event was emitted on all
      // affected instances.
      expect(events.primary.shift()).toBeInstanceOf(StorageCreateEvent);
      expect(events.proxy.shift()).toBeUndefined();
      expect(events.replica.shift()).toBeUndefined();

      // Assert that the contents of the Database are correct.
      const primaryDbContents = await primary
        .get(db.descriptor)
        .then((db) => db.getContents());

      const proxyDbContents = await proxy
        .get(db.descriptor)
        .then((db) => db.getContents());

      const replicaDbContents = await replica
        .get(db.descriptor)
        .then((db) => db.getContents());

      expect(primaryDbContents).toEqual(SQLITE_SAMPLE_FIXTURE);
      expect(proxyDbContents).toEqual(SQLITE_SAMPLE_FIXTURE);
      expect(replicaDbContents).toEqual(SQLITE_SAMPLE_FIXTURE);

      // 2. Assert that creating a Snapshot resolves.
      const snapshot = await primary.create(
        {
          type: 'snapshot',
          id: crypto.randomUUID(),
          database: {
            id: db.id,
          },
        },
        {
          contents: SQLITE_SAMPLE_FIXTURE,
        },
      );

      await sleep(ARTIFICAL_DELAY);

      // Assert that a `StorageCreateEvent` event was emitted on all
      // affected instances.
      expect(events.primary.shift()).toBeInstanceOf(StorageCreateEvent);
      expect(events.proxy.shift()).toBeUndefined();
      expect(events.replica.shift()).toBeUndefined();

      // Assert that the contents of the Snapshot are correct.
      const primarySnapshotContents = await primary
        .get(snapshot.descriptor)
        .then((snapshot) => snapshot.getContents());

      const proxySnapshotContents = await proxy
        .get(snapshot.descriptor)
        .then((snapshot) => snapshot.getContents());

      const replicaSnapshotContents = await replica
        .get(snapshot.descriptor)
        .then((snapshot) => snapshot.getContents());

      expect(primarySnapshotContents).toEqual(SQLITE_SAMPLE_FIXTURE);
      expect(proxySnapshotContents).toEqual(SQLITE_SAMPLE_FIXTURE);
      expect(replicaSnapshotContents).toEqual(SQLITE_SAMPLE_FIXTURE);

      // 3. Assert that creating a Branch resolves.
      const branch = await primary.create(
        {
          type: 'branch',
          id: crypto.randomUUID(),
          database: {
            id: db.id,
          },
        },
        {
          contents: SQLITE_SAMPLE_FIXTURE,
        },
      );

      await sleep(ARTIFICAL_DELAY);

      // Assert that a `StorageCreateEvent` event was emitted on all
      // affected instances.
      expect(events.primary.shift()).toBeInstanceOf(StorageCreateEvent);
      expect(events.proxy.shift()).toBeUndefined();
      expect(events.replica.shift()).toBeUndefined();

      // Assert that the contents of the Branch are correct.
      const primaryBranchContents = await primary
        .get(branch.descriptor)
        .then((branch) => branch.getContents());

      const proxyBranchContents = await proxy
        .get(branch.descriptor)
        .then((branch) => branch.getContents());

      const replicaBranchContents = await replica
        .get(branch.descriptor)
        .then((branch) => branch.getContents());

      expect(primaryBranchContents).toEqual(SQLITE_SAMPLE_FIXTURE);
      expect(proxyBranchContents).toEqual(SQLITE_SAMPLE_FIXTURE);
      expect(replicaBranchContents).toEqual(SQLITE_SAMPLE_FIXTURE);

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

      // 1. Assert that creating a Database resolves.
      const db = await proxy.create({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await sleep(ARTIFICAL_DELAY);

      // Assert that a `StorageCreateEvent` event was emitted on all
      // affected instances.
      expect(events.primary.shift()).toBeInstanceOf(StorageCreateEvent);
      expect(events.proxy.shift()).toBeInstanceOf(StorageCreateEvent);
      expect(events.replica.shift()).toBeUndefined();

      // 2. Assert that creating a Snapshot resolves.
      await proxy.create({
        type: 'snapshot',
        id: crypto.randomUUID(),
        database: {
          id: db.id,
        },
      });

      await sleep(ARTIFICAL_DELAY);

      // Assert that a `StorageCreateEvent` event was emitted on all
      // affected instances.
      expect(events.primary.shift()).toBeInstanceOf(StorageCreateEvent);
      expect(events.proxy.shift()).toBeInstanceOf(StorageCreateEvent);
      expect(events.replica.shift()).toBeUndefined();

      // 3. Assert that creating a Branch resolves.
      await proxy.create({
        type: 'branch',
        id: crypto.randomUUID(),
        database: {
          id: db.id,
        },
      });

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

      // 1. Assert that creating a Database resolves.
      const db = await proxy.create(
        {
          type: 'database',
          id: crypto.randomUUID(),
        },
        {
          contents: SQLITE_SAMPLE_FIXTURE,
        },
      );

      await sleep(ARTIFICAL_DELAY);

      // Assert that a `StorageCreateEvent` event was emitted on all
      // affected instances.
      expect(events.primary.shift()).toBeInstanceOf(StorageCreateEvent);
      expect(events.proxy.shift()).toBeInstanceOf(StorageCreateEvent);
      expect(events.replica.shift()).toBeUndefined();

      // Assert that the contents of the Database are correct.
      const primaryDbContents = await primary
        .get(db.descriptor)
        .then((db) => db.getContents());

      const proxyDbContents = await proxy
        .get(db.descriptor)
        .then((db) => db.getContents());

      const replicaDbContents = await replica
        .get(db.descriptor)
        .then((db) => db.getContents());

      expect(primaryDbContents).toEqual(SQLITE_SAMPLE_FIXTURE);
      expect(proxyDbContents).toEqual(SQLITE_SAMPLE_FIXTURE);
      expect(replicaDbContents).toEqual(SQLITE_SAMPLE_FIXTURE);

      // 2. Assert that creating a Snapshot resolves.
      const snapshot = await proxy.create(
        {
          type: 'snapshot',
          id: crypto.randomUUID(),
          database: {
            id: db.id,
          },
        },
        {
          contents: SQLITE_SAMPLE_FIXTURE,
        },
      );

      await sleep(ARTIFICAL_DELAY);

      // Assert that a `StorageCreateEvent` event was emitted on all
      // affected instances.
      expect(events.primary.shift()).toBeInstanceOf(StorageCreateEvent);
      expect(events.proxy.shift()).toBeInstanceOf(StorageCreateEvent);
      expect(events.replica.shift()).toBeUndefined();

      // Assert that the contents of the Snapshot are correct.
      const primarySnapshotContents = await primary
        .get(snapshot.descriptor)
        .then((snapshot) => snapshot.getContents());

      const proxySnapshotContents = await proxy
        .get(snapshot.descriptor)
        .then((snapshot) => snapshot.getContents());

      const replicaSnapshotContents = await replica
        .get(snapshot.descriptor)
        .then((snapshot) => snapshot.getContents());

      expect(primarySnapshotContents).toEqual(SQLITE_SAMPLE_FIXTURE);
      expect(proxySnapshotContents).toEqual(SQLITE_SAMPLE_FIXTURE);
      expect(replicaSnapshotContents).toEqual(SQLITE_SAMPLE_FIXTURE);

      // 3. Assert that creating a Branch resolves.
      const branch = await proxy.create(
        {
          type: 'branch',
          id: crypto.randomUUID(),
          database: {
            id: db.id,
          },
        },
        {
          contents: SQLITE_SAMPLE_FIXTURE,
        },
      );

      await sleep(ARTIFICAL_DELAY);

      // Assert that a `StorageCreateEvent` event was emitted on all
      // affected instances.
      expect(events.primary.shift()).toBeInstanceOf(StorageCreateEvent);
      expect(events.proxy.shift()).toBeInstanceOf(StorageCreateEvent);
      expect(events.replica.shift()).toBeUndefined();

      // Assert that the contents of the Branch are correct.
      const primaryBranchContents = await primary
        .get(branch.descriptor)
        .then((branch) => branch.getContents());

      const proxyBranchContents = await proxy
        .get(branch.descriptor)
        .then((branch) => branch.getContents());

      const replicaBranchContents = await replica
        .get(branch.descriptor)
        .then((branch) => branch.getContents());

      expect(primaryBranchContents).toEqual(SQLITE_SAMPLE_FIXTURE);
      expect(proxyBranchContents).toEqual(SQLITE_SAMPLE_FIXTURE);
      expect(replicaBranchContents).toEqual(SQLITE_SAMPLE_FIXTURE);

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

      // 1. Assert that creating a Database resolves.
      const db = await replica.create({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await sleep(ARTIFICAL_DELAY);

      // Assert that a `StorageCreateEvent` event was emitted on all
      // affected instances.
      expect(events.primary.shift()).toBeInstanceOf(StorageCreateEvent);
      expect(events.proxy.shift()).toBeInstanceOf(StorageCreateEvent);
      expect(events.replica.shift()).toBeInstanceOf(StorageCreateEvent);

      // 2. Assert that creating a Snapshot resolves.
      await replica.create({
        type: 'snapshot',
        id: crypto.randomUUID(),
        database: {
          id: db.id,
        },
      });

      await sleep(ARTIFICAL_DELAY);

      // Assert that a `StorageCreateEvent` event was emitted on all
      // affected instances.
      expect(events.primary.shift()).toBeInstanceOf(StorageCreateEvent);
      expect(events.proxy.shift()).toBeInstanceOf(StorageCreateEvent);
      expect(events.replica.shift()).toBeInstanceOf(StorageCreateEvent);

      // 3. Assert that creating a Branch resolves.
      await replica.create({
        type: 'branch',
        id: crypto.randomUUID(),
        database: {
          id: db.id,
        },
      });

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

      // 1. Assert that creating a Database resolves.
      const db = await replica.create(
        {
          type: 'database',
          id: crypto.randomUUID(),
        },
        {
          contents: SQLITE_SAMPLE_FIXTURE,
        },
      );

      await sleep(ARTIFICAL_DELAY);

      // Assert that a `StorageCreateEvent` event was emitted on all
      // affected instances.
      expect(events.primary.shift()).toBeInstanceOf(StorageCreateEvent);
      expect(events.proxy.shift()).toBeInstanceOf(StorageCreateEvent);
      expect(events.replica.shift()).toBeInstanceOf(StorageCreateEvent);

      // Assert that the contents of the Database are correct.
      const primaryDbContents = await primary
        .get(db.descriptor)
        .then((db) => db.getContents());

      const proxyDbContents = await proxy
        .get(db.descriptor)
        .then((db) => db.getContents());

      const replicaDbContents = await replica
        .get(db.descriptor)
        .then((db) => db.getContents());

      expect(primaryDbContents).toEqual(SQLITE_SAMPLE_FIXTURE);
      expect(proxyDbContents).toEqual(SQLITE_SAMPLE_FIXTURE);
      expect(replicaDbContents).toEqual(SQLITE_SAMPLE_FIXTURE);

      // 2. Assert that creating a Snapshot resolves.
      const snapshot = await replica.create(
        {
          type: 'snapshot',
          id: crypto.randomUUID(),
          database: {
            id: db.id,
          },
        },
        {
          contents: SQLITE_SAMPLE_FIXTURE,
        },
      );

      await sleep(ARTIFICAL_DELAY);

      // Assert that a `StorageCreateEvent` event was emitted on all
      // affected instances.
      expect(events.primary.shift()).toBeInstanceOf(StorageCreateEvent);
      expect(events.proxy.shift()).toBeInstanceOf(StorageCreateEvent);
      expect(events.replica.shift()).toBeInstanceOf(StorageCreateEvent);

      // Assert that the contents of the Snapshot are correct.
      const primarySnapshotContents = await primary
        .get(snapshot.descriptor)
        .then((snapshot) => snapshot.getContents());

      const proxySnapshotContents = await proxy

        .get(snapshot.descriptor)
        .then((snapshot) => snapshot.getContents());

      const replicaSnapshotContents = await replica
        .get(snapshot.descriptor)
        .then((snapshot) => snapshot.getContents());

      expect(primarySnapshotContents).toEqual(SQLITE_SAMPLE_FIXTURE);
      expect(proxySnapshotContents).toEqual(SQLITE_SAMPLE_FIXTURE);
      expect(replicaSnapshotContents).toEqual(SQLITE_SAMPLE_FIXTURE);

      // 3. Assert that creating a Branch resolves.
      const branch = await replica.create(
        {
          type: 'branch',
          id: crypto.randomUUID(),
          database: {
            id: db.id,
          },
        },
        {
          contents: SQLITE_SAMPLE_FIXTURE,
        },
      );

      await sleep(ARTIFICAL_DELAY);

      // Assert that a `StorageCreateEvent` event was emitted on all
      // affected instances.
      expect(events.primary.shift()).toBeInstanceOf(StorageCreateEvent);
      expect(events.proxy.shift()).toBeInstanceOf(StorageCreateEvent);
      expect(events.replica.shift()).toBeInstanceOf(StorageCreateEvent);

      // Assert that the contents of the Branch are correct.
      const primaryBranchContents = await primary
        .get(branch.descriptor)
        .then((branch) => branch.getContents());

      const proxyBranchContents = await proxy
        .get(branch.descriptor)
        .then((branch) => branch.getContents());

      const replicaBranchContents = await replica
        .get(branch.descriptor)
        .then((branch) => branch.getContents());

      expect(primaryBranchContents).toEqual(SQLITE_SAMPLE_FIXTURE);
      expect(proxyBranchContents).toEqual(SQLITE_SAMPLE_FIXTURE);
      expect(replicaBranchContents).toEqual(SQLITE_SAMPLE_FIXTURE);

      // Assert that no other events were emitted on any instance.
      expect(events.primary.length).toBe(0);
      expect(events.proxy.length).toBe(0);
      expect(events.replica.length).toBe(0);

      await destroy();
    });
  });
});
