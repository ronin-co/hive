import { resolve } from 'node:path';
import { defineBuildConfig } from 'unbuild';

export default defineBuildConfig({
  entries: ['src/index.ts', 'src/factory.ts', 'src/middleware.ts'],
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
