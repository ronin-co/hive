import { api } from '@hive/api';
import { BunDriver } from '@hive/bun-driver';
import { MemoryStorage } from '@hive/memory-storage';
import { EventEmitter, type EventMap, type Selector } from '@hive/sdk';
import { Server } from '@hive/server';
import { byteStreamToBinary } from '@hive/streams';
import getPort from 'get-port';
import { Hive } from 'hive';
import { RemoteStorage } from '@/index';

export const ARTIFICIAL_DELAY = 'GITHUB_ACTIONS' in process.env ? 50 : 10;

export class MockEmitter extends EventEmitter<EventMap> {
  public readonly log = new Map<
    keyof EventMap,
    Array<Parameters<EventMap[keyof EventMap]>>
  >();

  public override emit = <K extends keyof EventMap>(
    event: K,
    ...args: Parameters<EventMap[K]>
  ): void => {
    this.log.set(event, [...(this.log.get(event) ?? []), args]);

    this.emitter.emit(event as keyof EventMap, ...args);
  };
}

type Destroy = () => Promise<void>;

interface Context {
  instances: {
    l1A: Hive;
    l2A: Hive;
    l2B: Hive;
    l3AA: Hive;
    l3AB: Hive;
    l3BA: Hive;
  };
  events: {
    l1A: MockEmitter;
    l2A: MockEmitter;
    l2B: MockEmitter;
    l3AA: MockEmitter;
    l3AB: MockEmitter;
    l3BA: MockEmitter;
  };
  destroy: Destroy;
}

/**
 * Utility function to clear the log of all `MockEmitter` instances.
 *
 * @param context `Context` to clear the log of.
 */
export const clear = (context: Context): void => {
  for (const events of Object.values(context.events)) {
    events.log.clear();
  }
};

export const evs = (
  context: Context,
): Array<{
  name: string;
  log: Map<keyof EventMap, Array<Parameters<EventMap[keyof EventMap]>>>;
}> =>
  Object.entries(context.events).map(([name, events]) => ({
    name,
    log: events.log,
  }));

export const contents = (
  context: Context,
  selector: Selector<'database' | 'snapshot' | 'branch'>,
): Promise<Array<{ name: string; binary: Uint8Array }>> =>
  Promise.all([
    context.instances.l1A.storage
      .getContents(selector)
      .then(byteStreamToBinary)
      .then((contents) => ({
        name: 'L1-A',
        binary: contents,
      })),
    context.instances.l2A.storage
      .getContents(selector)
      .then(byteStreamToBinary)
      .then((contents) => ({
        name: 'L2-A',
        binary: contents,
      })),
    context.instances.l2B.storage
      .getContents(selector)
      .then(byteStreamToBinary)
      .then((contents) => ({
        name: 'L2-B',
        binary: contents,
      })),
    context.instances.l3AA.storage
      .getContents(selector)
      .then(byteStreamToBinary)
      .then((contents) => ({
        name: 'L3-AA',
        binary: contents,
      })),
    context.instances.l3AB.storage
      .getContents(selector)
      .then(byteStreamToBinary)
      .then((contents) => ({
        name: 'L3-AB',
        binary: contents,
      })),
    context.instances.l3BA.storage
      .getContents(selector)
      .then(byteStreamToBinary)
      .then((contents) => ({
        name: 'L3-BA',
        binary: contents,
      })),
  ]);

/**
 * Spawn a mock-infrastructure for testing complex replication.
 *
 * The infrastructure is organized in layers and implements the
 * following hierarchy:
 *
 *              l1A
 *            /     \
 *          l2A     l2B
 *         /   \       \
 *      l3AA  l3AB    l3BA
 *
 * Layer-1: Single leader (l1A).
 * Layer-2: Two replicas (l2A, l2B).
 * Layer-3: Two replicas for each Layer-2 instance (l3AA, l3AB, l3BA, l3BB).
 *
 * @returns Promise resolving a tuple with the spawned instances
 * and a destroy function.
 */
export const setup = async (): Promise<Context> => {
  const [l1APort, l2APort, l2BPort, l3AAPort, l3ABPort, l3BAPort] = await Promise.all([
    getPort(),
    getPort(),
    getPort(),
    getPort(),
    getPort(),
    getPort(),
    getPort(),
  ]);

  const l1AEvents = new MockEmitter();

  const l1A = await new Hive({
    events: l1AEvents,
    storage: ({ events }) =>
      new MemoryStorage({
        events,
        driver: new BunDriver(),
      }),
  }).start();

  const l1AServer = new Server({
    port: l1APort,
    storage: l1A.storage,
    events: l1A.events,
    extend: (router) => router.route('/api', api),
  }).start();

  const l2AEvents = new MockEmitter();

  const l2A = await new Hive({
    events: l2AEvents,
    storage: ({ events }) =>
      new RemoteStorage({
        events,
        remote: {
          host: `http://localhost:${l1APort}`,
        },
        cache: ({ logger }) =>
          new MemoryStorage({
            logger,
            driver: new BunDriver(),
          }),
      }),
  }).start();

  const l2AServer = new Server({
    port: l2APort,
    storage: l2A.storage,
    events: l2A.events,
    extend: (router) => router.route('/api', api),
  }).start();

  const l2BEvents = new MockEmitter();

  const l2B = await new Hive({
    events: l2BEvents,
    storage: ({ events }) =>
      new RemoteStorage({
        events,
        remote: {
          host: `http://localhost:${l1APort}`,
        },
        cache: ({ logger }) =>
          new MemoryStorage({
            logger,
            driver: new BunDriver(),
          }),
      }),
  }).start();

  const l2BServer = new Server({
    port: l2BPort,
    storage: l2B.storage,
    events: l2B.events,
    extend: (router) => router.route('/api', api),
  }).start();

  const l3AAEvents = new MockEmitter();

  const l3AA = await new Hive({
    events: l3AAEvents,
    storage: ({ events }) =>
      new RemoteStorage({
        events,
        remote: {
          host: `http://localhost:${l2APort}`,
        },
        cache: ({ logger }) =>
          new MemoryStorage({
            logger,
            driver: new BunDriver(),
          }),
      }),
  }).start();

  const l3AAServer = new Server({
    port: l3AAPort,
    storage: l3AA.storage,
    events: l3AA.events,
    extend: (router) => router.route('/api', api),
  }).start();

  const l3ABEvents = new MockEmitter();

  const l3AB = await new Hive({
    events: l3ABEvents,
    storage: ({ events }) =>
      new RemoteStorage({
        events,
        remote: {
          host: `http://localhost:${l2APort}`,
        },
        cache: ({ logger }) =>
          new MemoryStorage({
            logger,
            driver: new BunDriver(),
          }),
      }),
  }).start();

  const l3ABServer = new Server({
    port: l3ABPort,
    storage: l3AB.storage,
    events: l3AB.events,
    extend: (router) => router.route('/api', api),
  }).start();

  const l3BAEvents = new MockEmitter();

  const l3BA = await new Hive({
    events: l3BAEvents,
    storage: ({ events }) =>
      new RemoteStorage({
        events,
        remote: {
          host: `http://localhost:${l2BPort}`,
        },
        cache: ({ logger }) =>
          new MemoryStorage({
            logger,
            driver: new BunDriver(),
          }),
      }),
  }).start();

  const l3BAServer = new Server({
    port: l3BAPort,
    storage: l3BA.storage,
    events: l3BA.events,
    extend: (router) => router.route('/api', api),
  }).start();

  const destroy: Destroy = async () => {
    // Stop Layer 3 instances.
    l3AAServer.stop();
    await l3AA.stop();

    l3ABServer.stop();
    await l3AB.stop();

    l3BAServer.stop();
    await l3BA.stop();

    // Stop Layer 2 instances.
    l2AServer.stop();
    await l2A.stop();

    l2BServer.stop();
    await l2B.stop();

    // Stop Layer 1 instance.
    l1AServer.stop();
    await l1A.stop();
  };

  return {
    instances: {
      l1A,
      l2A,
      l2B,
      l3AA,
      l3AB,
      l3BA,
    },
    events: {
      l1A: l1AEvents,
      l2A: l2AEvents,
      l2B: l2BEvents,
      l3AA: l3AAEvents,
      l3AB: l3ABEvents,
      l3BA: l3BAEvents,
    },
    destroy,
  };
};
