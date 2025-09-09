import { defineBuildConfig } from 'obuild/config';

export default defineBuildConfig({
  entries: [
    {
      type: 'bundle',
      input: ['src/index.ts', 'src/middleware.ts', 'src/response.ts'],
      rolldown: {
        platform: 'browser',
        resolve: {
          tsconfigFilename: 'tsconfig.json',
        },
      },
    },
  ],
});
