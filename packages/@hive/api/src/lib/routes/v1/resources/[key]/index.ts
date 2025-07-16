import { factory } from '@hive/server/factory';
import { auth, resource } from '@hive/server/middleware';
import { endTime, startTime } from 'hono/timing';
import type { ApiResponse } from '@/lib/response';

export const GetResourceDetails = factory.createHandlers(
  resource(),

  (c, next) => auth({ resource: c.get('resource')! })(c, next),

  async (c) => {
    const trace = c.get('trace');
    const selector = c.get('resource')!;

    startTime(c, 'processing');

    await c.env.storage.get(selector, { trace });

    endTime(c, 'processing');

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

    return c.json<typeof res>(res);
  },
);

export const DeleteResource = factory.createHandlers(
  resource(),

  (c, next) => auth({ resource: c.get('resource')! })(c, next),

  async (c) => {
    const trace = c.get('trace');
    const selector = c.get('resource')!;

    startTime(c, 'processing');

    await c.env.storage.delete(selector, { trace });

    endTime(c, 'processing');

    const res: ApiResponse<{ resource: { key: string } }> = {
      data: {
        resource: {
          key: selector.key,
        },
      },
      error: null,
    };

    return c.json<typeof res>(res);
  },
);
