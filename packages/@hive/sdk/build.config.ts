import { defineBuildConfig } from 'obuild/config';

export default defineBuildConfig({
  entries: [
    {
      type: 'bundle',
      input: [
        'src/index.ts',
        'src/errors/index.ts',
        'src/events/index.ts',
        'src/auth.ts',
        'src/connection.ts',
        'src/database.ts',
        'src/driver.ts',
        'src/format.ts',
        'src/logger.ts',
        'src/namespace.ts',
        'src/operation.ts',
        'src/protocol.ts',
        'src/selector.ts',
        'src/sqlite.ts',
        'src/storage.ts',
        'src/test-fixtures.ts',
        'src/transaction.ts',
      ],
      rolldown: {
        platform: 'browser',
        resolve: {
          tsconfigFilename: 'tsconfig.json',
        },
      },
    },
  ],
});
