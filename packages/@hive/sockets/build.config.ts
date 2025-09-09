import { defineBuildConfig } from 'obuild/config';

export default defineBuildConfig({
  entries: [
    {
      type: 'bundle',
      input: ['src/index.ts', 'src/client/index.ts', 'src/server/index.ts'],
      rolldown: {
        platform: 'browser',
        resolve: {
          tsconfigFilename: 'tsconfig.json',
        },
      },
    },
  ],
});
