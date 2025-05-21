import { defineConfig } from 'tsup';

export default defineConfig(() => ({
  clean: true,
  dts: true,
  format: 'esm',
  sourcemap: true,
  entry: {
    index: 'src/index.ts',
    auth: 'src/lib/auth/index.ts',
    binding: 'src/lib/binding/index.ts',
    driver: 'src/lib/driver/index.ts',
    errors: 'src/lib/errors/index.ts',
    logger: 'src/lib/logger/index.ts',
    operation: 'src/lib/operation/index.ts',
    query: 'src/lib/query/index.ts',
    resource: 'src/lib/resource/index.ts',
    sqlite: 'src/lib/sqlite/index.ts',
    storage: 'src/lib/storage/index.ts',
  },
}));
