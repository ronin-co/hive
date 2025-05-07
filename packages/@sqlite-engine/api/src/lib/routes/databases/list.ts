import type { ApiResponse } from '@/index';
import { factory } from '@/lib/factory';
import { auth } from '@/lib/middleware';
import type { SerializedResourceDescriptor } from '@sqlite-engine/sdk';
import { endTime, startTime } from 'hono/timing';

/**
 * Endpoint for listing all Databases.
 *
 * @returns `ApiResponse` containing the list of serialized Database descriptors.
 */
export const ListDatabasesHandler = factory.createHandlers(
  auth({ resource: null }),

  async (c) => {
    const trace = c.get('trace');

    startTime(c, 'processing');

    const databases = await c.env.storage.list({ type: 'database' }, { trace });

    endTime(c, 'processing');

    const res: ApiResponse<Array<SerializedResourceDescriptor>> = {
      data: databases,
      error: null,
    };

    return c.json<typeof res>(res);
  },
);
