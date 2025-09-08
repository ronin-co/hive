import { resolve } from 'node:path';
import { defineBuildConfig } from 'unbuild';

export default defineBuildConfig({
  entries: [
    'src/errors/index.ts',
    'src/events/index.ts',
    'src/auth.ts',
    'src/connection.ts',
    'src/database.ts',
    'src/driver.ts',
    'src/format.ts',
    'src/index.ts',
    'src/logger.ts',
    'src/namespace.ts',
    'src/operation.ts',
    'src/selector.ts',
    'src/sqlite.ts',
    'src/storage.ts',
    'src/transaction.ts',
  ],
  declaration: true,
  sourcemap: true,
  clean: true,
  failOnWarn: false,
  externals: ['bun', 'bun:sqlite'],
  alias: {
    '~': resolve(__dirname),
    '@': resolve(__dirname, 'src'),
  },
});
