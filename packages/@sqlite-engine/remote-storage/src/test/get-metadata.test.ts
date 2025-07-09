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
  test('getMetadata(Database)', async () => {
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
      metadata: {
        createdAt: new Date().toISOString(),
      },
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `getMetadata` resolves the expected metadata.
      expect(await local.storage.getMetadata(selector)).toEqual({
        size: expect.any(Number),
        createdAt: expect.any(String),
      });
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('getMetadata(Database (cached))', async () => {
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
      metadata: {
        createdAt: new Date().toISOString(),
      },
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `getMetadata` resolves the expected metadata.
      expect(await local.storage.getMetadata(selector)).toEqual({
        size: expect.any(Number),
        createdAt: expect.any(String),
      });
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('getMetadata(Database (no metadata))', async () => {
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

      // Assert that `getMetadata` resolves the expected metadata.
      expect(await local.storage.getMetadata(selector)).toEqual({
        size: expect.any(Number),
      });
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('getMetadata(Database (no metadata, cached))', async () => {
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

      // Assert that `getMetadata` resolves the expected metadata.
      expect(await local.storage.getMetadata(selector)).toEqual({
        size: expect.any(Number),
      });
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('getMetadata(Database (non-existent))', async () => {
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

      // Assert that `getMetadata` rejects with a `ResourceNotFoundError`.
      expect(local.storage.getMetadata(selector)).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('getMetadata(Database) (invalid credentials)', async () => {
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
      metadata: {
        createdAt: new Date().toISOString(),
      },
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `getMetadata` rejects with an `InvalidCredentialsError`.
      expect(local.storage.getMetadata(selector)).rejects.toThrow(
        InvalidCredentialsError,
      );
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('getMetadata(Database) (missing credentials)', async () => {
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
      metadata: {
        createdAt: new Date().toISOString(),
      },
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `getMetadata` rejects with a `MissingCredentialsError`.
      expect(local.storage.getMetadata(selector)).rejects.toThrow(
        MissingCredentialsError,
      );
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('getMetadata(Namespace)', async () => {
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
      metadata: {
        createdAt: new Date().toISOString(),
      },
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `getMetadata` resolves the expected metadata.
      expect(await local.storage.getMetadata(selector)).toEqual({
        createdAt: expect.any(String),
      });
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('getMetadata(Namespace (cached))', async () => {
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
      metadata: {
        createdAt: new Date().toISOString(),
      },
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `getMetadata` resolves the expected metadata.
      expect(await local.storage.getMetadata(selector)).toEqual({
        createdAt: expect.any(String),
      });
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('getMetadata(Namespace (no metadata))', async () => {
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

      // Assert that `getMetadata` resolves the expected metadata.
      expect(await local.storage.getMetadata(selector)).toEqual({});
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('getMetadata(Namespace (no metadata, cached))', async () => {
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

      // Assert that `getMetadata` resolves the expected metadata.
      expect(await local.storage.getMetadata(selector)).toEqual({});
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('getMetadata(Namespace (non-existent))', async () => {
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

      // Assert that `getMetadata` rejects with a `ResourceNotFoundError`.
      expect(local.storage.getMetadata(selector)).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('getMetadata(Namespace) (invalid credentials)', async () => {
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
      metadata: {
        createdAt: new Date().toISOString(),
      },
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `getMetadata` rejects with an `InvalidCredentialsError`.
      expect(local.storage.getMetadata(selector)).rejects.toThrow(
        InvalidCredentialsError,
      );
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('getMetadata(Namespace) (missing credentials)', async () => {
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
      metadata: {
        createdAt: new Date().toISOString(),
      },
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `getMetadata` rejects with a `MissingCredentialsError`.
      expect(local.storage.getMetadata(selector)).rejects.toThrow(
        MissingCredentialsError,
      );
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });
});
