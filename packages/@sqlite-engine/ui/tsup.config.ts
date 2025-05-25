import { defineConfig } from 'tsup';

export default defineConfig(() => ({
  clean: true,
  dts: true,
  format: 'esm',
  sourcemap: true,
  entry: {
    index: 'src/index.ts',
    middleware: 'src/lib/middleware/index.ts',
    factory: 'src/lib/factory.ts',
    selector: 'src/lib/selector.ts',
  },
}));
