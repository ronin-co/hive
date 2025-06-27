import { BunDriver } from '@sqlite-engine/bun-driver';
import { ConsoleLogger } from '@sqlite-engine/console-logger';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import { serve } from 'bun';
import { Engine } from 'sqlite-engine';
import { Server } from '@sqlite-engine/server';
import index from '@/index.html';
import { resolve } from 'node:path';

const engine = new Engine({
  logger: new ConsoleLogger(),
  storage: ({ events }) => new MemoryStorage({
    events,
    driver: new BunDriver(),
  }),
});

const webServer = serve({
  port: 3000,
  development: true,
  routes: {
    '/*': index,
    '/sqlite3.wasm': () => {
      const path = resolve(import.meta.dirname, 'public', 'sqlite3.wasm');
      const file = Bun.file(path);

      return new Response(file.stream(), {
        headers: {
          'Content-Type': 'application/wasm',
        },
      });
    },
  },
});

const engineServer = new Server({
  port: 3001,
  storage: engine.storage,
  logger: engine.logger,
  sockets: {
    events: engine.events
  }
}).start();

await engine.create({ type: 'database', id: crypto.randomUUID() });

process.on('SIGINT', async () => {
  await engineServer.stop();
  await webServer.stop();

  await engine.stop();

  process.exit(0);
});