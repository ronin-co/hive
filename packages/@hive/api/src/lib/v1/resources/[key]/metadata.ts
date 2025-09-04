import type { MetadataFor } from '@hive/sdk/selector';
import { factory } from '@hive/server/factory';
import { auth, resource } from '@hive/server/middleware';
import { endTime, startTime } from 'hono/timing';
import type { ApiResponse } from '@/response';

/**
 * Endpoint for retrieving the metadata of a Resource.
 *
 * @returns `ApiResponse` containing the metadata of the Resource.
 */
export const GetResourceMetadata = factory.createHandlers(
  resource(),

  (c, next) => auth({ resource: c.get('resource')! })(c, next),

  async (c) => {
    const trace = c.get('trace');
    const selector = c.get('resource')!;

    startTime(c, 'processing');

    const metadata = await c.env.storage.getMetadata(selector, { trace });

    endTime(c, 'processing');

    const res: ApiResponse<{
      resource: {
        key: string;
      };
      metadata: MetadataFor<typeof selector>;
    }> = {
      data: {
        resource: {
          key: selector.key,
        },
        metadata,
      },
      error: null,
    };

    return c.json<typeof res>(res);
  },
);
