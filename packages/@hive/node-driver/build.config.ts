import { resolve } from 'node:path';
import { defineBuildConfig } from 'unbuild';

export default defineBuildConfig({
  entries: ['src/index.ts'],
  declaration: true,
  clean: true,
  failOnWarn: false,
  externals: ['node:sqlite', 'node:fs', 'node:fs/promises', 'node:path', 'node:stream'],
  alias: {
    '~': resolve(__dirname),
    '@': resolve(__dirname, 'src'),
  },
});
