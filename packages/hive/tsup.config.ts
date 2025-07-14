import { defineConfig } from 'tsup';

export default defineConfig(() => ({
  clean: true,
  dts: true,
  format: 'esm',
  sourcemap: true,
  external: ['bun', 'bun:sqlite'],
  entry: {
    index: 'src/index.ts',

    api: 'src/exports/api/index.ts',
    'api/client': 'src/exports/api/client.ts',
    'api/factory': 'src/exports/api/factory.ts',
    'api/middleware': 'src/exports/api/middleware.ts',
    'api/response': 'src/exports/api/response.ts',
    'api/routes': 'src/exports/api/routes.ts',

    'api-key-auth': 'src/exports/api-key-auth/index.ts',

    'bun-driver': 'src/exports/bun-driver/index.ts',

    'console-logger': 'src/exports/console-logger/index.ts',

    'disk-storage': 'src/exports/disk-storage/index.ts',

    'loki-logger': 'src/exports/loki-logger/index.ts',

    'memory-storage': 'src/exports/memory-storage/index.ts',

    'remote-storage': 'src/exports/remote-storage/index.ts',

    's3-storage': 'src/exports/s3-storage/index.ts',
    's3-storage/s3-client': 'src/exports/s3-storage/s3-client.ts',

    sdk: 'src/exports/sdk/index.ts',
    'sdk/auth': 'src/exports/sdk/auth.ts',
    'sdk/connection': 'src/exports/sdk/connection.ts',
    'sdk/database': 'src/exports/sdk/database.ts',
    'sdk/driver': 'src/exports/sdk/driver.ts',
    'sdk/errors': 'src/exports/sdk/errors.ts',
    'sdk/events': 'src/exports/sdk/events.ts',
    'sdk/format': 'src/exports/sdk/format.ts',
    'sdk/logger': 'src/exports/sdk/logger.ts',
    'sdk/namespace': 'src/exports/sdk/namespace.ts',
    'sdk/operation': 'src/exports/sdk/operation.ts',
    'sdk/query': 'src/exports/sdk/query.ts',
    'sdk/selector': 'src/exports/sdk/selector.ts',
    'sdk/sqlite': 'src/exports/sdk/sqlite.ts',
    'sdk/storage': 'src/exports/sdk/storage.ts',

    server: 'src/exports/server/index.ts',

    snapshots: 'src/exports/snapshots/index.ts',

    sockets: 'src/exports/sockets/index.ts',
    'sockets/client': 'src/exports/sockets/client.ts',
    'sockets/server': 'src/exports/sockets/server.ts',

    'split-logger': 'src/exports/split-logger/index.ts',

    'static-auth': 'src/exports/static-auth/index.ts',

    streams: 'src/exports/streams/index.ts',
  },
}));
