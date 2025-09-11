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
    startTime(c, 'processing');

    const trace = c.get('trace');
    const selector = c.get('resource')!;

    const metadata = await c.env.storage.getMetadata(selector, { trace });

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

    endTime(c, 'processing');

    return c.json<typeof res>(res);
  },
);
