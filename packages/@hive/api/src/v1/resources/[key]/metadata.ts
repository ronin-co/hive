import type { MetadataFor } from '@hive/sdk/selector';
import { factory } from '@hive/server/factory';
import { auth, resource } from '@hive/server/middleware';
import { endTime, startTime } from 'hono/timing';

/**
 * Endpoint for retrieving the metadata of a Resource.
 *
 * @returns Response containing the metadata of the Resource.
 */
export const GetResourceMetadata = factory.createHandlers(
  resource(),

  (c, next) => auth({ resource: c.get('resource')! })(c, next),

  async (c) => {
    const trace = c.get('trace');
    const selector = c.get('resource')!;

    startTime(c, 'storage');

    const metadata = await c.env.storage.getMetadata(selector, { trace });

    endTime(c, 'storage');

    return c.json(
      {
        data: {
          resource: {
            key: selector.key,
          },
          metadata: metadata as MetadataFor<typeof selector>,
        },
        error: null,
      },
      200,
    );
  },
);
