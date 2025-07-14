import { endTime, startTime } from 'hono/timing';
import { auth } from '@/lib/middleware';
import type { ApiResponse } from '@/lib/response';
import { factory } from '@/lib/factory';
import { resource } from '@/lib/middleware/lib/resource';

export const FreeResource = factory.createHandlers(
  resource(),

  (c, next) => auth({ resource: c.get('resource')! })(c, next),

  async (c) => {
    const trace = c.get('trace');
    const selector = c.get('resource')!;

    startTime(c, 'processing');

    await c.env.storage.free(selector, { trace });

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
