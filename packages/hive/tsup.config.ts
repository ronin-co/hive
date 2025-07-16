import { defineConfig } from 'tsup';

export default defineConfig(() => ({
  clean: true,
  dts: true,
  format: 'esm',
  sourcemap: true,
  external: ['bun', 'bun:sqlite'],
  entry: {
    // `hive`
    index: 'src/index.ts',

    // `hive/api`
    api: 'src/lib/api/index.ts',
    'api/middleware': 'src/lib/api/middleware.ts',
    'api/response': 'src/lib/api/response.ts',

    // `hive/api-key-auth`
    'api-key-auth': 'src/lib/api-key-auth/index.ts',

    // `hive/bun-driver`
    'bun-driver': 'src/lib/bun-driver/index.ts',

    // `hive/console-logger`
    'console-logger': 'src/lib/console-logger/index.ts',

    // `hive/disk-storage`
    'disk-storage': 'src/lib/disk-storage/index.ts',

    // `hive/loki-logger`
    'loki-logger': 'src/lib/loki-logger/index.ts',

    // `hive/memory-storage`
    'memory-storage': 'src/lib/memory-storage/index.ts',

    // `hive/remote-storage`
    'remote-storage': 'src/lib/remote-storage/index.ts',

    // `hive/s3-storage`
    's3-storage': 'src/lib/s3-storage/index.ts',

    // `hive/s3-storage/s3-client`
    's3-storage/s3-client': 'src/lib/s3-storage/s3-client.ts',

    // `hive/sdk`
    sdk: 'src/lib/sdk/index.ts',
    'sdk/auth': 'src/lib/sdk/auth.ts',
    'sdk/connection': 'src/lib/sdk/connection.ts',
    'sdk/database': 'src/lib/sdk/database.ts',
    'sdk/driver': 'src/lib/sdk/driver.ts',
    'sdk/errors': 'src/lib/sdk/errors.ts',
    'sdk/events': 'src/lib/sdk/events.ts',
    'sdk/format': 'src/lib/sdk/format.ts',
    'sdk/logger': 'src/lib/sdk/logger.ts',
    'sdk/namespace': 'src/lib/sdk/namespace.ts',
    'sdk/operation': 'src/lib/sdk/operation.ts',
    'sdk/query': 'src/lib/sdk/query.ts',
    'sdk/selector': 'src/lib/sdk/selector.ts',
    'sdk/sqlite': 'src/lib/sdk/sqlite.ts',
    'sdk/storage': 'src/lib/sdk/storage.ts',

    // `hive/server`
    server: 'src/lib/server/index.ts',
    'server/factory': 'src/lib/server/factory.ts',
    'server/middleware': 'src/lib/server/middleware.ts',

    // `hive/snapshots`
    snapshots: 'src/lib/snapshots/index.ts',

    // `hive/sockets`
    sockets: 'src/lib/sockets/index.ts',
    'sockets/client': 'src/lib/sockets/client.ts',
    'sockets/server': 'src/lib/sockets/server.ts',

    // `hive/split-logger`
    'split-logger': 'src/lib/split-logger/index.ts',

    // `hive/static-auth`
    'static-auth': 'src/lib/static-auth/index.ts',

    // `hive/streams`
    streams: 'src/lib/streams/index.ts',
  },
}));
