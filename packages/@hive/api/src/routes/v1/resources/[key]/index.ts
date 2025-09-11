import { factory } from '@hive/server/factory';
import { auth, resource } from '@hive/server/middleware';
import { endTime, startTime } from 'hono/timing';
import type { ApiResponse } from '@/response';

export const GetResource = factory.createHandlers(
  resource(),

  (c, next) => auth({ resource: c.get('resource')! })(c, next),

  async (c) => {
    startTime(c, 'processing');

    const trace = c.get('trace');
    const selector = c.get('resource')!;

    await c.env.storage.get(selector, { trace });

    const res: ApiResponse<{
      resource: {
        key: string;
      };
    }> = {
      data: {
        resource: {
          key: selector.key,
        },
      },
      error: null,
    };

    endTime(c, 'processing');

    return c.json<typeof res>(res);
  },
);

export const DeleteResource = factory.createHandlers(
  resource(),

  (c, next) => auth({ resource: c.get('resource')! })(c, next),

  async (c) => {
    startTime(c, 'processing');

    const trace = c.get('trace');
    const selector = c.get('resource')!;

    await c.env.storage.delete(selector, { trace });

    const res: ApiResponse<{ resource: { key: string } }> = {
      data: {
        resource: {
          key: selector.key,
        },
      },
      error: null,
    };

    endTime(c, 'processing');

    return c.json<typeof res>(res);
  },
);
