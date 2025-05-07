import { BunDriver } from '@sqlite-engine/bun-driver';
import { ConsoleLogger } from '@sqlite-engine/console-logger';
import { RemoteStorage } from '@sqlite-engine/remote-storage';
import { Server } from '@sqlite-engine/server';
import { Engine } from 'sqlite-engine';

const logger = new ConsoleLogger();

const engine = new Engine({
  logger,
  storage: new RemoteStorage({
    logger,
    remote: {
      host: 'http://localhost:3000',
    },
    state: {
      driver: new BunDriver({
        logger,
      }),
    },
  }),
});

const server = new Server({
  logger,
  storage: engine.storage,
  port: 3001,
}).start();

process.on('SIGINT', async () => {
  await engine.stop();
  server.stop();

  process.exit(0);
});
