import { defineConfig } from 'tsup';

export default defineConfig(() => ({
  clean: true,
  dts: true,
  format: 'esm',
  sourcemap: true,
  entry: {
    index: 'src/index.ts',
    client: 'src/lib/client/index.ts',
    server: 'src/lib/server/index.ts',
  },
}));
