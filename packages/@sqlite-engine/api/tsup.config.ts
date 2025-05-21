import { defineConfig } from 'tsup';

export default defineConfig(() => ({
  clean: true,
  dts: true,
  format: 'esm',
  sourcemap: true,
  entry: {
    index: 'src/index.ts',
    middleware: 'src/lib/middleware/index.ts',
    routes: 'src/lib/routes/index.ts',
    client: 'src/lib/client.ts',
    factory: 'src/lib/factory.ts',
    response: 'src/lib/response.ts',
    selector: 'src/lib/selector.ts',
  },
}));
