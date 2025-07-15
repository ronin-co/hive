import { InvalidSelectorError, type Selector } from '@hive/sdk';
import { endTime, startTime } from 'hono/timing';
import { factory } from '@/lib/factory';
import { auth } from '@/lib/middleware';
import { resource } from '@/lib/middleware/lib/resource';
import type { ApiResponse } from '@/lib/response';

/**
 * Endpoint for retrieving the size of a Resource.
 *
 * @returns `ApiResponse` containing the size of the Resource.
 */
export const GetResourceSize = factory.createHandlers(
  resource(),

  (c, next) => auth({ resource: c.get('resource')! })(c, next),

  async (c) => {
    const trace = c.get('trace');
    const selector = c.get('resource')!;

    startTime(c, 'processing');

    if (!['database', 'snapshot', 'branch'].includes(selector.type))
      throw new InvalidSelectorError(selector);

    const size = await c.env.storage.getSize(
      selector as Selector<'database' | 'snapshot' | 'branch'>,
      { trace },
    );

    endTime(c, 'processing');
    const res: ApiResponse<{
      resource: {
        key: string;
      };
      size: number;
    }> = {
      data: {
        resource: {
          key: selector.key,
        },
        size,
      },
      error: null,
    };

    return c.json<typeof res>(res);
  },
);
