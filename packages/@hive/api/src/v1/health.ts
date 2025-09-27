import { factory } from '@hive/server/factory';

export const GetHealth = factory.createHandlers((c) =>
  c.json(
    {
      data: null,
      error: null,
    },
    200,
  ),
);
