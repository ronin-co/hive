import { ConsoleLogger } from '@sqlite-engine/console-logger';
import { OpfsStorage } from '@sqlite-engine/opfs-storage';
import { RemoteStorage } from '@sqlite-engine/remote-storage';
import { WasmDriver } from '@sqlite-engine/wasm-driver';
import { Engine } from 'sqlite-engine';

const logger = new ConsoleLogger();

const engine = new Engine({
  logger,
  storage: new RemoteStorage({
    logger,
    remote: {
      host: 'http://localhost:3000',
    },
    cache: new OpfsStorage({
      driver: new WasmDriver({
        locateBinary: () => 'http://localhost:3000/sqlite3.wasm',
      }),
    }),
  }),
});

console.info({
  databases: await engine.list(),
});

const db = await engine.get({ type: 'database', id: 'sample-db' });

console.info({
  db,
});
