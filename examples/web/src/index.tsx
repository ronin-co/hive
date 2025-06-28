import { resolve } from 'node:path';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { ConsoleLogger } from '@sqlite-engine/console-logger';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import type { Statement } from '@sqlite-engine/sdk';
import { Server } from '@sqlite-engine/server';
import { build, file } from 'bun';
import { Engine } from 'sqlite-engine';

const engine = new Engine({
  logger: new ConsoleLogger(),
  storage: ({ events }) =>
    new MemoryStorage({
      events,
      driver: new BunDriver(),
    }),
});

const client = await build({
  entrypoints: [resolve(import.meta.dirname, 'client.tsx')],
  target: 'browser',
  format: 'esm',
  minify: true,
});

const worker = await build({
  entrypoints: [resolve(import.meta.dirname, 'worker.ts')],
  target: 'browser',
  format: 'esm',
  minify: true,
});

const server = new Server({
  port: 3000,
  storage: engine.storage,
  logger: engine.logger,
  sockets: {
    events: engine.events,
  },
  app: (app) => {
    app.get('/client', () => {
      return new Response(file(resolve(import.meta.dirname, 'index.html')).stream(), {
        headers: {
          'Content-Type': 'text/html',

          // Required to enable OPFS.
          'Cross-Origin-Opener-Policy': 'same-origin',
          'Cross-Origin-Embedder-Policy': 'require-corp',
        },
      });
    });

    app.get('/bundle.js', async () => {
      return new Response(await client.outputs[0]!.text(), {
        headers: {
          'Content-Type': 'text/javascript',

          // Required to enable OPFS.
          'Cross-Origin-Opener-Policy': 'same-origin',
          'Cross-Origin-Embedder-Policy': 'require-corp',
        },
      });
    });

    app.get('/worker.js', async () => {
      return new Response(await worker.outputs[0]!.text(), {
        headers: {
          'Content-Type': 'text/javascript',

          // Required to enable OPFS.
          'Cross-Origin-Opener-Policy': 'same-origin',
          'Cross-Origin-Embedder-Policy': 'require-corp',
        },
      });
    });

    app.get('/sqlite3-opfs-async-proxy.js', () => {
      return new Response(
        file(resolve(import.meta.dirname, 'public', 'proxy.js')).stream(),
        {
          headers: {
            'Content-Type': 'text/javascript',

            // Required to enable OPFS.
            'Cross-Origin-Opener-Policy': 'same-origin',
            'Cross-Origin-Embedder-Policy': 'require-corp',
          },
        },
      );
    });

    app.get('/sqlite3.wasm', () => {
      return new Response(
        file(resolve(import.meta.dirname, 'public', 'sqlite3.wasm')).stream(),
        {
          headers: {
            'Content-Type': 'application/wasm',
          },
        },
      );
    });
  },
}).start();

const db = await engine.create({ type: 'database', id: 'sample-db' });

await db.query({
  statements: ['CREATE TABLE IF NOT EXISTS samples (sample TEXT PRIMARY KEY);'],
  transaction: 'DEFERRED',
  raw: false,
});

// Insert a total of 1 million rows in batches of 10 000 each.
for (let i = 0; i < 1_000_000; i += 10_000) {
  const statements: Array<Statement> = [];

  for (let j = 0; j < 10_000; j++) {
    statements.push({
      sql: 'INSERT INTO samples (sample) VALUES (?);',
      params: [crypto.randomUUID()],
    });
  }

  await db.query({
    statements,
    transaction: 'DEFERRED',
    raw: false,
  });
}

process.on('SIGINT', async () => {
  await server.stop();
  await engine.stop();

  process.exit(0);
});
