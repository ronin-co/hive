import { type ApiResponse, auth } from '@/index';
import { factory } from '@/lib/factory';
import { resource } from '@/lib/middleware/lib/resource';
import type { SerializedSelector } from '@sqlite-engine/sdk';
import { endTime, startTime } from 'hono/timing';

/**
 * Endpoint for retrieving the size of a Resource.
 *
 * @returns `ApiResponse` containing the size of the Resource.
 */
export const GetResourceSize = factory.createHandlers(
  resource(),

  (c, next) =>
    auth({
      resource: c.get('resource')!,
    })(c, next),

  async (c) => {
    const trace = c.get('trace');
    const selector = c.get('resource')!;

    startTime(c, 'processing');

    const size = await c.env.storage.getSize(selector, { trace });

    endTime(c, 'processing');
    const res: ApiResponse<{
      resource: {
        selector: SerializedSelector;
        key: string;
      };
      size: number;
    }> = {
      data: {
        resource: {
          selector: selector.toJSON(),
          key: selector.key,
        },
        size,
      },
      error: null,
    };

    return c.json<typeof res>(res);
  },
);
