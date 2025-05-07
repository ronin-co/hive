import { describe, expect, test } from 'bun:test';
import { ResourceQueryEvent } from '@sqlite-engine/sdk';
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
  describe('query database', () => {
    test('on primary instance (loaded)', async () => {
      const { primary, proxy, replica, destroy } = await prepare();

      const events = {
        primary: new Array<ResourceQueryEvent>(),
        proxy: new Array<ResourceQueryEvent>(),
        replica: new Array<ResourceQueryEvent>(),
      };

      primary.events.on(ResourceQueryEvent.type, (event) => events.primary.push(event));
      proxy.events.on(ResourceQueryEvent.type, (event) => events.proxy.push(event));
      replica.events.on(ResourceQueryEvent.type, (event) => events.replica.push(event));

      const id = crypto.randomUUID();

      await primary.create({
        type: 'database',
        id,
      });

      const db = await primary.get({ type: 'database', id });

      await primary.get({ type: 'database', id: db.id });
      await proxy.get({ type: 'database', id: db.id });
      await replica.get({ type: 'database', id: db.id });

      // Test ------------------------------------------------------------------

      // 1. Assert that querying the Database resolves.
      await db.query({
        statements: [
          {
            statement: 'CREATE TABLE IF NOT EXISTS samples (sample TEXT);',
            params: [],
          },
          {
            statement: 'INSERT INTO samples (sample) VALUES (?);',
            params: [crypto.randomUUID()],
          },
          {
            statement: 'SELECT * FROM samples;',
            params: [],
          },
        ],
      });

      await sleep(ARTIFICAL_DELAY);

      // Assert that a `ResourceQueryEvent` event was emitted on all
      // affected instances.
      expect(events.primary.shift()).toBeInstanceOf(ResourceQueryEvent);
      expect(events.proxy.shift()).toBeInstanceOf(ResourceQueryEvent);
      expect(events.replica.shift()).toBeInstanceOf(ResourceQueryEvent);

      // Assert that the Database state is consistent on all instances.
      const primaryHash = await primary.get(db.descriptor).then((db) => db.getHash());
      const proxyHash = await proxy.get(db.descriptor).then((db) => db.getHash());
      const replicaHash = await replica.get(db.descriptor).then((db) => db.getHash());

      expect(primaryHash).toBe(proxyHash);
      expect(primaryHash).toBe(replicaHash);

      // Assert that no other events were emitted on any instance.
      expect(events.primary.length).toBe(0);
      expect(events.proxy.length).toBe(0);
      expect(events.replica.length).toBe(0);

      await destroy();
    });

    test('on primary instance (not loaded)', async () => {
      const { primary, proxy, replica, destroy } = await prepare();

      const events = {
        primary: new Array<ResourceQueryEvent>(),
        proxy: new Array<ResourceQueryEvent>(),
        replica: new Array<ResourceQueryEvent>(),
      };

      primary.events.on(ResourceQueryEvent.type, (event) => events.primary.push(event));
      proxy.events.on(ResourceQueryEvent.type, (event) => events.proxy.push(event));
      replica.events.on(ResourceQueryEvent.type, (event) => events.replica.push(event));

      const id = crypto.randomUUID();

      await primary.create({
        type: 'database',
        id,
      });

      const db = await primary.get({ type: 'database', id });

      // Test ------------------------------------------------------------------

      // 1. Assert that querying the Database resolves.
      await db.query({
        statements: [
          {
            statement: 'CREATE TABLE IF NOT EXISTS samples (sample TEXT);',
            params: [],
          },
          {
            statement: 'INSERT INTO samples (sample) VALUES (?);',
            params: [crypto.randomUUID()],
          },
          {
            statement: 'SELECT * FROM samples;',
            params: [],
          },
        ],
      });

      await sleep(ARTIFICAL_DELAY);

      // Assert that a `ResourceQueryEvent` event was emitted on all
      // affected instances.
      expect(events.primary.shift()).toBeInstanceOf(ResourceQueryEvent);
      expect(events.proxy.shift()).toBeUndefined();
      expect(events.replica.shift()).toBeUndefined();

      // Assert that the Database state is consistent on all instances.
      const primaryHash = await primary.get(db.descriptor).then((db) => db.getHash());
      const proxyHash = await proxy.get(db.descriptor).then((db) => db.getHash());
      const replicaHash = await replica.get(db.descriptor).then((db) => db.getHash());

      expect(primaryHash).toBe(proxyHash);
      expect(primaryHash).toBe(replicaHash);

      // Assert that no other events were emitted on any instance.
      expect(events.primary.length).toBe(0);
      expect(events.proxy.length).toBe(0);
      expect(events.replica.length).toBe(0);

      await destroy();
    });

    test('on proxy instance (loaded)', async () => {
      const { primary, proxy, replica, destroy } = await prepare();

      const events = {
        primary: new Array<ResourceQueryEvent>(),
        proxy: new Array<ResourceQueryEvent>(),
        replica: new Array<ResourceQueryEvent>(),
      };

      primary.events.on(ResourceQueryEvent.type, (event) => events.primary.push(event));
      proxy.events.on(ResourceQueryEvent.type, (event) => events.proxy.push(event));
      replica.events.on(ResourceQueryEvent.type, (event) => events.replica.push(event));

      const id = crypto.randomUUID();

      await primary.create({
        type: 'database',
        id,
      });

      const db = await proxy.get({ type: 'database', id });

      await primary.get({ type: 'database', id: db.id });
      await proxy.get({ type: 'database', id: db.id });
      await replica.get({ type: 'database', id: db.id });

      // Test ------------------------------------------------------------------

      // 1. Assert that querying the Database resolves.
      await db.query({
        statements: [
          {
            statement: 'CREATE TABLE IF NOT EXISTS samples (sample TEXT);',
            params: [],
          },
          {
            statement: 'INSERT INTO samples (sample) VALUES (?);',
            params: [crypto.randomUUID()],
          },
          {
            statement: 'SELECT * FROM samples;',
            params: [],
          },
        ],
      });

      await sleep(ARTIFICAL_DELAY);

      // Assert that a `ResourceQueryEvent` event was emitted on all
      // affected instances.
      expect(events.primary.shift()).toBeInstanceOf(ResourceQueryEvent);
      expect(events.proxy.shift()).toBeInstanceOf(ResourceQueryEvent);
      expect(events.replica.shift()).toBeInstanceOf(ResourceQueryEvent);

      // Assert that the Database state is consistent on all instances.
      const primaryHash = await primary.get(db.descriptor).then((db) => db.getHash());
      const proxyHash = await proxy.get(db.descriptor).then((db) => db.getHash());
      const replicaHash = await replica.get(db.descriptor).then((db) => db.getHash());

      expect(primaryHash).toBe(proxyHash);
      expect(primaryHash).toBe(replicaHash);

      // Assert that no other events were emitted on any instance.
      expect(events.primary.length).toBe(0);
      expect(events.proxy.length).toBe(0);
      expect(events.replica.length).toBe(0);

      await destroy();
    });

    test('on proxy instance (not loaded)', async () => {
      const { primary, proxy, replica, destroy } = await prepare();

      const events = {
        primary: new Array<ResourceQueryEvent>(),
        proxy: new Array<ResourceQueryEvent>(),
        replica: new Array<ResourceQueryEvent>(),
      };

      primary.events.on(ResourceQueryEvent.type, (event) => events.primary.push(event));
      proxy.events.on(ResourceQueryEvent.type, (event) => events.proxy.push(event));
      replica.events.on(ResourceQueryEvent.type, (event) => events.replica.push(event));

      const id = crypto.randomUUID();

      await primary.create({
        type: 'database',
        id,
      });

      const db = await proxy.get({ type: 'database', id });

      // Test ------------------------------------------------------------------

      // 1. Assert that querying the Database resolves.
      await db.query({
        statements: [
          {
            statement: 'CREATE TABLE IF NOT EXISTS samples (sample TEXT);',
            params: [],
          },
          {
            statement: 'INSERT INTO samples (sample) VALUES (?);',
            params: [crypto.randomUUID()],
          },
          {
            statement: 'SELECT * FROM samples;',
            params: [],
          },
        ],
      });

      await sleep(ARTIFICAL_DELAY);

      // Assert that a `ResourceQueryEvent` event was emitted on all
      // affected instances.
      expect(events.primary.shift()).toBeInstanceOf(ResourceQueryEvent);
      expect(events.proxy.shift()).toBeInstanceOf(ResourceQueryEvent);
      expect(events.replica.shift()).toBeUndefined();

      // Assert that the Database state is consistent on all instances.
      const primaryHash = await primary.get(db.descriptor).then((db) => db.getHash());
      const proxyHash = await proxy.get(db.descriptor).then((db) => db.getHash());
      const replicaHash = await replica.get(db.descriptor).then((db) => db.getHash());

      expect(primaryHash).toBe(proxyHash);
      expect(primaryHash).toBe(replicaHash);

      // Assert that no other events were emitted on any instance.
      expect(events.primary.length).toBe(0);
      expect(events.proxy.length).toBe(0);
      expect(events.replica.length).toBe(0);

      await destroy();
    });

    test('on replica instance (loaded)', async () => {
      const { primary, proxy, replica, destroy } = await prepare();

      const events = {
        primary: new Array<ResourceQueryEvent>(),
        proxy: new Array<ResourceQueryEvent>(),
        replica: new Array<ResourceQueryEvent>(),
      };

      primary.events.on(ResourceQueryEvent.type, (event) => events.primary.push(event));
      proxy.events.on(ResourceQueryEvent.type, (event) => events.proxy.push(event));
      replica.events.on(ResourceQueryEvent.type, (event) => events.replica.push(event));

      const id = crypto.randomUUID();

      await primary.create({
        type: 'database',
        id,
      });

      const db = await replica.get({ type: 'database', id });

      await primary.get({ type: 'database', id: db.id });
      await proxy.get({ type: 'database', id: db.id });
      await replica.get({ type: 'database', id: db.id });

      // Test ------------------------------------------------------------------

      // 1. Assert that querying the Database resolves.
      await db.query({
        statements: [
          {
            statement: 'CREATE TABLE IF NOT EXISTS samples (sample TEXT);',
            params: [],
          },
          {
            statement: 'INSERT INTO samples (sample) VALUES (?);',
            params: [crypto.randomUUID()],
          },
          {
            statement: 'SELECT * FROM samples;',
            params: [],
          },
        ],
      });

      await sleep(ARTIFICAL_DELAY);

      // Assert that a `ResourceQueryEvent` event was emitted on all
      // affected instances.
      expect(events.primary.shift()).toBeInstanceOf(ResourceQueryEvent);
      expect(events.proxy.shift()).toBeInstanceOf(ResourceQueryEvent);
      expect(events.replica.shift()).toBeInstanceOf(ResourceQueryEvent);

      // Assert that the Database state is consistent on all instances.
      const primaryHash = await primary.get(db.descriptor).then((db) => db.getHash());
      const proxyHash = await proxy.get(db.descriptor).then((db) => db.getHash());
      const replicaHash = await replica.get(db.descriptor).then((db) => db.getHash());

      expect(proxyHash).toBe(primaryHash);
      expect(replicaHash).toBe(primaryHash);

      // Assert that no other events were emitted on any instance.
      expect(events.primary.length).toBe(0);
      expect(events.proxy.length).toBe(0);
      expect(events.replica.length).toBe(0);

      await destroy();
    });

    test('on replica instance (not loaded)', async () => {
      const { primary, proxy, replica, destroy } = await prepare();

      const events = {
        primary: new Array<ResourceQueryEvent>(),
        proxy: new Array<ResourceQueryEvent>(),
        replica: new Array<ResourceQueryEvent>(),
      };

      primary.events.on(ResourceQueryEvent.type, (event) => events.primary.push(event));
      proxy.events.on(ResourceQueryEvent.type, (event) => events.proxy.push(event));
      replica.events.on(ResourceQueryEvent.type, (event) => events.replica.push(event));

      const id = crypto.randomUUID();

      await primary.create({
        type: 'database',
        id,
      });

      const db = await replica.get({ type: 'database', id });

      // Test ------------------------------------------------------------------

      // 1. Assert that querying the Database resolves.
      await db.query({
        statements: [
          {
            statement: 'CREATE TABLE IF NOT EXISTS samples (sample TEXT);',
            params: [],
          },
          {
            statement: 'INSERT INTO samples (sample) VALUES (?);',
            params: [crypto.randomUUID()],
          },
          {
            statement: 'SELECT * FROM samples;',
            params: [],
          },
        ],
      });

      await sleep(ARTIFICAL_DELAY);

      // Assert that a `ResourceQueryEvent` event was emitted on all
      // affected instances.
      expect(events.primary.shift()).toBeInstanceOf(ResourceQueryEvent);
      expect(events.proxy.shift()).toBeInstanceOf(ResourceQueryEvent);
      expect(events.replica.shift()).toBeInstanceOf(ResourceQueryEvent);

      // Assert that the Database state is consistent on all instances.
      const primaryHash = await primary.get(db.descriptor).then((db) => db.getHash());
      const proxyHash = await proxy.get(db.descriptor).then((db) => db.getHash());
      const replicaHash = await replica.get(db.descriptor).then((db) => db.getHash());

      expect(proxyHash).toBe(primaryHash);
      expect(replicaHash).toBe(primaryHash);

      // Assert that no other events were emitted on any instance.
      expect(events.primary.length).toBe(0);
      expect(events.proxy.length).toBe(0);
      expect(events.replica.length).toBe(0);

      await destroy();
    });
  });
});
