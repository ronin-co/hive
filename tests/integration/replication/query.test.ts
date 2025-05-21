import { describe, expect, test } from 'bun:test';
import { ResourceQueryEvent, Selector } from '@sqlite-engine/sdk';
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
  describe('query resource', () => {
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

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await primary.create(selector);

      const db = await primary.get(selector);

      await primary.get({ type: 'database', id: db.id });
      await proxy.get({ type: 'database', id: db.id });
      await replica.get({ type: 'database', id: db.id });

      // Test ------------------------------------------------------------------

      // 1. Assert that querying the Database resolves.
      await db.query({
        statements: [
          {
            sql: 'CREATE TABLE IF NOT EXISTS samples (sample TEXT);',
            params: [],
          },
          {
            sql: 'INSERT INTO samples (sample) VALUES (?);',
            params: [crypto.randomUUID()],
          },
          {
            sql: 'SELECT * FROM samples;',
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

      // Assert that the Resource state is consistent on all instances.
      const primaryHash = await primary.get(selector).then((db) => db.getHash());
      const proxyHash = await proxy.get(selector).then((db) => db.getHash());
      const replicaHash = await replica.get(selector).then((db) => db.getHash());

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

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await primary.create(selector);

      const db = await primary.get(selector);

      // Test ------------------------------------------------------------------

      // 1. Assert that querying the Database resolves.
      await db.query({
        statements: [
          {
            sql: 'CREATE TABLE IF NOT EXISTS samples (sample TEXT);',
            params: [],
          },
          {
            sql: 'INSERT INTO samples (sample) VALUES (?);',
            params: [crypto.randomUUID()],
          },
          {
            sql: 'SELECT * FROM samples;',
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
      const primaryHash = await primary.get(selector).then((db) => db.getHash());
      const proxyHash = await proxy.get(selector).then((db) => db.getHash());
      const replicaHash = await replica.get(selector).then((db) => db.getHash());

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

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await primary.create(selector);

      const db = await proxy.get(selector);

      await primary.get(selector);
      await proxy.get(selector);
      await replica.get(selector);

      // Test ------------------------------------------------------------------

      // 1. Assert that querying the Database resolves.
      await db.query({
        statements: [
          {
            sql: 'CREATE TABLE IF NOT EXISTS samples (sample TEXT);',
            params: [],
          },
          {
            sql: 'INSERT INTO samples (sample) VALUES (?);',
            params: [crypto.randomUUID()],
          },
          {
            sql: 'SELECT * FROM samples;',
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
      const primaryHash = await primary.get(selector).then((db) => db.getHash());
      const proxyHash = await proxy.get(selector).then((db) => db.getHash());
      const replicaHash = await replica.get(selector).then((db) => db.getHash());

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

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await primary.create(selector);

      const db = await proxy.get(selector);

      // Test ------------------------------------------------------------------

      // 1. Assert that querying the Database resolves.
      await db.query({
        statements: [
          {
            sql: 'CREATE TABLE IF NOT EXISTS samples (sample TEXT);',
            params: [],
          },
          {
            sql: 'INSERT INTO samples (sample) VALUES (?);',
            params: [crypto.randomUUID()],
          },
          {
            sql: 'SELECT * FROM samples;',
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
      const primaryHash = await primary.get(selector).then((db) => db.getHash());
      const proxyHash = await proxy.get(selector).then((db) => db.getHash());
      const replicaHash = await replica.get(selector).then((db) => db.getHash());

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

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await primary.create(selector);

      const db = await replica.get(selector);

      await primary.get(selector);
      await proxy.get(selector);
      await replica.get(selector);

      // Test ------------------------------------------------------------------

      // 1. Assert that querying the Database resolves.
      await db.query({
        statements: [
          {
            sql: 'CREATE TABLE IF NOT EXISTS samples (sample TEXT);',
            params: [],
          },
          {
            sql: 'INSERT INTO samples (sample) VALUES (?);',
            params: [crypto.randomUUID()],
          },
          {
            sql: 'SELECT * FROM samples;',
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
      const primaryHash = await primary.get(selector).then((db) => db.getHash());
      const proxyHash = await proxy.get(selector).then((db) => db.getHash());
      const replicaHash = await replica.get(selector).then((db) => db.getHash());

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

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await primary.create(selector);

      const db = await replica.get(selector);

      // Test ------------------------------------------------------------------

      // 1. Assert that querying the Database resolves.
      await db.query({
        statements: [
          {
            sql: 'CREATE TABLE IF NOT EXISTS samples (sample TEXT);',
            params: [],
          },
          {
            sql: 'INSERT INTO samples (sample) VALUES (?);',
            params: [crypto.randomUUID()],
          },
          {
            sql: 'SELECT * FROM samples;',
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
      const primaryHash = await primary.get(selector).then((db) => db.getHash());
      const proxyHash = await proxy.get(selector).then((db) => db.getHash());
      const replicaHash = await replica.get(selector).then((db) => db.getHash());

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
