import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import {
  InvalidCredentialsError,
  MissingCredentialsError,
  ResourceNotFoundError,
} from '@sqlite-engine/sdk';
import { Server } from '@sqlite-engine/server';
import { StaticAuth } from '@sqlite-engine/static-auth';
import getPort from 'get-port';
import { Engine, Selector } from 'sqlite-engine';
import { RemoteStorage } from '@/index';

describe('RemoteStorage', () => {
  test('setMetadata(Database)', async () => {
    // Setup -----------------------------------------------------------------
    const port = await getPort();

    const remote = await new Engine({
      storage: ({ events }) =>
        new MemoryStorage({
          events,
          driver: new BunDriver(),
        }),
    }).start();

    const server = new Server({
      port,
      storage: remote.storage,
      sockets: {
        events: remote.events,
      },
    }).start();

    const local = await new Engine({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: {
            host: `http://localhost:${port}`,
          },
          cache: ({ logger }) =>
            new MemoryStorage({
              logger,
              driver: new BunDriver(),
            }),
        }),
    }).start();

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await remote.storage.create(selector, {
      metadata: null,
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `setMetadata` resolves the updated metadata.
      expect(
        await local.storage.setMetadata(selector, {
          createdAt: new Date().toISOString(),
        }),
      ).toEqual({
        size: expect.any(Number),
        createdAt: expect.any(String),
      });
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('setMetadata(Database (cached))', async () => {
    // Setup -----------------------------------------------------------------
    const port = await getPort();

    const remote = await new Engine({
      storage: ({ events }) =>
        new MemoryStorage({
          events,
          driver: new BunDriver(),
        }),
    }).start();

    const server = new Server({
      port,
      storage: remote.storage,
      sockets: {
        events: remote.events,
      },
    }).start();

    const local = await new Engine({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: {
            host: `http://localhost:${port}`,
          },
          cache: ({ logger }) =>
            new MemoryStorage({
              logger,
              driver: new BunDriver(),
            }),
        }),
    }).start();

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await local.storage.create(selector, {
      metadata: null,
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `setMetadata` resolves the updated metadata.
      expect(
        await local.storage.setMetadata(selector, {
          createdAt: new Date().toISOString(),
        }),
      ).toEqual({
        size: expect.any(Number),
        createdAt: expect.any(String),
      });

      // Assert that `getMetadata` resolves the expected metadata.
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('setMetadata(Database (non-existent))', async () => {
    // Setup -----------------------------------------------------------------
    const port = await getPort();

    const remote = await new Engine({
      storage: ({ events }) =>
        new MemoryStorage({
          events,
          driver: new BunDriver(),
        }),
    }).start();

    const server = new Server({
      port,
      storage: remote.storage,
      sockets: {
        events: remote.events,
      },
    }).start();

    const local = await new Engine({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: {
            host: `http://localhost:${port}`,
          },
          cache: ({ logger }) =>
            new MemoryStorage({
              logger,
              driver: new BunDriver(),
            }),
        }),
    }).start();

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `setMetadata` rejects with a `ResourceNotFoundError`.
      expect(
        local.storage.setMetadata(selector, {
          createdAt: new Date().toISOString(),
        }),
      ).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('setMetadata(Database) (invalid credentials)', async () => {
    // Setup -----------------------------------------------------------------
    const port = await getPort();

    const remote = await new Engine({
      storage: ({ events }) =>
        new MemoryStorage({
          events,
          driver: new BunDriver(),
        }),
    }).start();

    const server = new Server({
      port,
      storage: remote.storage,
      sockets: {
        events: remote.events,
      },
      auth: new StaticAuth(['super-secret']),
    }).start();

    const local = await new Engine({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: {
            host: `http://localhost:${port}`,
            token: 'invalid',
          },
          cache: ({ logger }) =>
            new MemoryStorage({
              logger,
              driver: new BunDriver(),
            }),
        }),
    }).start();

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await remote.storage.create(selector, {
      metadata: null,
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `setMetadata` rejects with an `InvalidCredentialsError`.
      expect(
        local.storage.setMetadata(selector, {
          createdAt: new Date().toISOString(),
        }),
      ).rejects.toThrow(InvalidCredentialsError);

      // Assert that the metadata of the Resource were not updated on the
      // remote instance.
      expect(await remote.storage.getMetadata(selector)).toEqual({
        size: expect.any(Number),
      });

      // Assert that the metadata of the Resource were not updated on the
      // local instance.
      expect(await (local.storage as RemoteStorage).cache!.has(selector)).toEqual(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('setMetadata(Database) (missing credentials)', async () => {
    // Setup -----------------------------------------------------------------
    const port = await getPort();

    const remote = await new Engine({
      storage: ({ events }) =>
        new MemoryStorage({
          events,
          driver: new BunDriver(),
        }),
    }).start();

    const server = new Server({
      port,
      storage: remote.storage,
      sockets: {
        events: remote.events,
      },
      auth: new StaticAuth(['super-secret']),
    }).start();

    const local = await new Engine({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: {
            host: `http://localhost:${port}`,
            token: null,
          },
          cache: ({ logger }) =>
            new MemoryStorage({
              logger,
              driver: new BunDriver(),
            }),
        }),
    }).start();

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await remote.storage.create(selector, {
      metadata: null,
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `setMetadata` rejects with a `MissingCredentialsError`.
      expect(
        local.storage.setMetadata(selector, {
          createdAt: new Date().toISOString(),
        }),
      ).rejects.toThrow(MissingCredentialsError);

      // Assert that the metadata of the Resource were not updated on the
      // remote instance.
      expect(await remote.storage.getMetadata(selector)).toEqual({
        size: expect.any(Number),
      });

      // Assert that the metadata of the Resource were not updated on the
      // local instance.
      expect(await (local.storage as RemoteStorage).cache!.has(selector)).toEqual(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('setMetadata(Namespace)', async () => {
    // Setup -----------------------------------------------------------------
    const port = await getPort();

    const remote = await new Engine({
      storage: ({ events }) =>
        new MemoryStorage({
          events,
          driver: new BunDriver(),
        }),
    }).start();

    const server = new Server({
      port,
      storage: remote.storage,
      sockets: {
        events: remote.events,
      },
    }).start();

    const local = await new Engine({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: {
            host: `http://localhost:${port}`,
          },
          cache: ({ logger }) =>
            new MemoryStorage({
              logger,
              driver: new BunDriver(),
            }),
        }),
    }).start();

    const selector = new Selector({
      type: 'namespace',
      id: crypto.randomUUID(),
    });

    await remote.storage.create(selector, {
      metadata: null,
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `setMetadata` resolves the updated metadata.
      expect(
        await local.storage.setMetadata(selector, {
          createdAt: new Date().toISOString(),
        }),
      ).toEqual({
        createdAt: expect.any(String),
      });
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('setMetadata(Namespace (cached))', async () => {
    // Setup -----------------------------------------------------------------
    const port = await getPort();

    const remote = await new Engine({
      storage: ({ events }) =>
        new MemoryStorage({
          events,
          driver: new BunDriver(),
        }),
    }).start();

    const server = new Server({
      port,
      storage: remote.storage,
      sockets: {
        events: remote.events,
      },
    }).start();

    const local = await new Engine({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: {
            host: `http://localhost:${port}`,
          },
          cache: ({ logger }) =>
            new MemoryStorage({
              logger,
              driver: new BunDriver(),
            }),
        }),
    }).start();

    const selector = new Selector({
      type: 'namespace',
      id: crypto.randomUUID(),
    });

    await local.storage.create(selector, {
      metadata: null,
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `setMetadata` resolves the updated metadata.
      expect(
        await local.storage.setMetadata(selector, {
          createdAt: new Date().toISOString(),
        }),
      ).toEqual({
        createdAt: expect.any(String),
      });
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('setMetadata(Namespace (non-existent))', async () => {
    // Setup -----------------------------------------------------------------
    const port = await getPort();

    const remote = await new Engine({
      storage: ({ events }) =>
        new MemoryStorage({
          events,
          driver: new BunDriver(),
        }),
    }).start();

    const server = new Server({
      port,
      storage: remote.storage,
      sockets: {
        events: remote.events,
      },
    }).start();

    const local = await new Engine({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: {
            host: `http://localhost:${port}`,
          },
          cache: ({ logger }) =>
            new MemoryStorage({
              logger,
              driver: new BunDriver(),
            }),
        }),
    }).start();

    const selector = new Selector({
      type: 'namespace',
      id: crypto.randomUUID(),
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `setMetadata` rejects with a `ResourceNotFoundError`.
      expect(
        local.storage.setMetadata(selector, {
          createdAt: new Date().toISOString(),
        }),
      ).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('setMetadata(Namespace) (invalid credentials)', async () => {
    // Setup -----------------------------------------------------------------
    const port = await getPort();

    const remote = await new Engine({
      storage: ({ events }) =>
        new MemoryStorage({
          events,
          driver: new BunDriver(),
        }),
    }).start();

    const server = new Server({
      port,
      storage: remote.storage,
      sockets: {
        events: remote.events,
      },
      auth: new StaticAuth(['super-secret']),
    }).start();

    const local = await new Engine({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: {
            host: `http://localhost:${port}`,
            token: 'invalid',
          },
          cache: ({ logger }) =>
            new MemoryStorage({
              logger,
              driver: new BunDriver(),
            }),
        }),
    }).start();

    const selector = new Selector({
      type: 'namespace',
      id: crypto.randomUUID(),
    });

    await remote.storage.create(selector, {
      metadata: null,
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `setMetadata` rejects with an `InvalidCredentialsError`.
      expect(
        local.storage.setMetadata(selector, {
          createdAt: new Date().toISOString(),
        }),
      ).rejects.toThrow(InvalidCredentialsError);

      // Assert that the metadata of the Resource were not updated on the
      // remote instance.
      expect(await remote.storage.getMetadata(selector)).toEqual({});

      // Assert that the metadata of the Resource were not updated on the
      // local instance.
      expect(await (local.storage as RemoteStorage).cache!.has(selector)).toEqual(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('setMetadata(Namespace) (missing credentials)', async () => {
    // Setup -----------------------------------------------------------------
    const port = await getPort();

    const remote = await new Engine({
      storage: ({ events }) =>
        new MemoryStorage({
          events,
          driver: new BunDriver(),
        }),
    }).start();

    const server = new Server({
      port,
      storage: remote.storage,
      sockets: {
        events: remote.events,
      },
      auth: new StaticAuth(['super-secret']),
    }).start();

    const local = await new Engine({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: {
            host: `http://localhost:${port}`,
            token: null,
          },
          cache: ({ logger }) =>
            new MemoryStorage({
              logger,
              driver: new BunDriver(),
            }),
        }),
    }).start();

    const selector = new Selector({
      type: 'namespace',
      id: crypto.randomUUID(),
    });

    await remote.storage.create(selector, {
      metadata: null,
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `setMetadata` rejects with a `MissingCredentialsError`.
      expect(
        local.storage.setMetadata(selector, {
          createdAt: new Date().toISOString(),
        }),
      ).rejects.toThrow(MissingCredentialsError);

      // Assert that the metadata of the Resource were not updated on the
      // remote instance.
      expect(await remote.storage.getMetadata(selector)).toEqual({});

      // Assert that the metadata of the Resource were not updated on the
      // local instance.
      expect(await (local.storage as RemoteStorage).cache!.has(selector)).toEqual(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });
});
