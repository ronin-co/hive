import { BunDriver } from '@sqlite-engine/bun-driver';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import { RemoteStorage } from '@sqlite-engine/remote-storage';
import { Server } from '@sqlite-engine/server';
import getPort from 'get-port';
import { Engine } from 'sqlite-engine';
import { MockStorage } from './storage.ts';

export const prepare = async (): Promise<{
  primary: Engine;
  proxy: Engine;
  replica: Engine;
  destroy: () => Promise<void>;
}> => {
  const [primaryPort, proxyPort, replicaPort] = await Promise.all([
    getPort(),
    getPort(),
    getPort(),
  ]);

  const primary = await new Engine({
    storage: ({ events }) =>
      new MockStorage(
        new MemoryStorage({
          events,
          driver: new BunDriver(),
        }),
      ),
  }).start();

  const primaryServer = new Server({
    storage: primary.storage,
    port: primaryPort,
    sockets: {
      events: primary.events,
    },
  }).start();

  const proxy = await new Engine({
    storage: ({ events }) =>
      new RemoteStorage({
        events,
        remote: {
          host: `http://localhost:${primaryServer.port}`,
        },
        state: {
          driver: new BunDriver(),
        },
      }),
  }).start();

  const proxyServer = new Server({
    storage: proxy.storage,
    port: proxyPort,
    sockets: {
      events: proxy.events,
    },
  }).start();

  const replica = await new Engine({
    storage: ({ events }) =>
      new RemoteStorage({
        events,
        remote: {
          host: `http://localhost:${proxyServer.port}`,
        },
        state: {
          driver: new BunDriver(),
        },
      }),
  }).start();

  const replicaServer = new Server({
    storage: replica.storage,
    port: replicaPort,
    sockets: {
      events: replica.events,
    },
  }).start();

  return {
    primary,
    proxy,
    replica,
    destroy: async () => {
      await replica.stop();
      replicaServer.stop();

      await proxy.stop();
      proxyServer.stop();

      await primary.stop();
      primaryServer.stop();
    },
  };
};
