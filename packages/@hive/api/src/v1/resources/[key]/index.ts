import { factory } from '@hive/server/factory';
import { auth, resource } from '@hive/server/middleware';
import { endTime, startTime } from 'hono/timing';

export const GetResource = factory.createHandlers(
  resource(),

  (c, next) => auth({ resource: c.get('resource')! })(c, next),

  async (c) => {
    const trace = c.get('trace');
    const selector = c.get('resource')!;

    startTime(c, 'storage');

    await c.env.storage.get(selector, { trace });

    endTime(c, 'storage');

    return c.json(
      {
        data: {
          resource: {
            key: selector.key,
          },
        },
        error: null,
      },
      200,
    );
  },
);

export const DeleteResource = factory.createHandlers(
  resource(),

  (c, next) => auth({ resource: c.get('resource')! })(c, next),

  async (c) => {
    const trace = c.get('trace');
    const selector = c.get('resource')!;

    startTime(c, 'storage');

    await c.env.storage.delete(selector, { trace });

    endTime(c, 'storage');

    return c.json(
      {
        data: {
          resource: {
            key: selector.key,
          },
        },
        error: null,
      },
      200,
    );
  },
);
