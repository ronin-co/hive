import { defineBuildConfig } from 'obuild/config';

export default defineBuildConfig({
  entries: [
    {
      type: 'bundle',
      input: ['src/index.ts'],
      rolldown: {
        external: ['bun:sqlite'],
        resolve: {
          tsconfigFilename: 'tsconfig.json',
        },
      },
    },
  ],
});
