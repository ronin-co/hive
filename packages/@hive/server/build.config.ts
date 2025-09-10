import { defineBuildConfig } from 'obuild/config';

export default defineBuildConfig({
  entries: [
    {
      type: 'bundle',
      input: ['src/index.ts', 'src/factory.ts', 'src/middleware.ts'],
      rolldown: {
        platform: 'browser',
        external: ['bun'],
        resolve: {
          tsconfigFilename: 'tsconfig.json',
        },
      },
    },
  ],
});
