import { endTime, startTime } from 'hono/timing';
import { type ApiResponse, auth } from '@/index';
import { factory } from '@/lib/factory';
import { resource } from '@/lib/middleware/lib/resource';

/**
 * Endpoint for retrieving the hash of a Resource.
 *
 * @returns `ApiResponse` containing the hash of the Resource.
 */
export const GetResourceHash = factory.createHandlers(
  resource(),

  (c, next) => auth({ resource: c.get('resource')! })(c, next),

  async (c) => {
    const trace = c.get('trace');
    const selector = c.get('resource')!;

    startTime(c, 'processing');

    const hash = await c.env.storage.getHash(selector, { trace });

    endTime(c, 'processing');

    const res: ApiResponse<{
      resource: {
        key: string;
      };
      hash: string;
    }> = {
      data: {
        resource: {
          key: selector.key,
        },
        hash,
      },
      error: null,
    };

    return c.json<typeof res>(res);
  },
);
