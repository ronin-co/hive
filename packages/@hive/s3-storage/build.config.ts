import { defineBuildConfig } from 'obuild/config';

export default defineBuildConfig({
  entries: [
    {
      type: 'bundle',
      input: ['src/index.ts', 'src/s3-client/index.ts'],
      rolldown: {
        platform: 'browser',
        resolve: {
          tsconfigFilename: 'tsconfig.json',
        },
      },
    },
  ],
});
