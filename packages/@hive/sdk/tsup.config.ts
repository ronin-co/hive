import { defineConfig } from 'tsup';

export default defineConfig(() => ({
  clean: true,
  dts: true,
  format: 'esm',
  sourcemap: true,
  entry: {
    index: 'src/index.ts',
    auth: 'src/lib/auth.ts',
    errors: 'src/lib/errors/index.ts',
    events: 'src/lib/events/index.ts',
    query: 'src/lib/query/index.ts',
    connection: 'src/lib/connection.ts',
    database: 'src/lib/database.ts',
    driver: 'src/lib/driver.ts',
    format: 'src/lib/format.ts',
    logger: 'src/lib/logger.ts',
    namespace: 'src/lib/namespace.ts',
    operation: 'src/lib/operation.ts',
    selector: 'src/lib/selector.ts',
    sqlite: 'src/lib/sqlite.ts',
    storage: 'src/lib/storage.ts',
  },
}));
