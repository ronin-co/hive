import { factory } from '@hive/server/factory';

export const GetIndex = factory.createHandlers(async (c) =>
  c.json(
    {
      data: {
        version: c.get('api-version'),
      },
      error: null,
    },
    200,
  ),
);
