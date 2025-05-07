import type { ApiResponse } from '@/index';
import { factory } from '@/lib/factory';
import { auth } from '@/lib/middleware';
import { zValidator } from '@hono/zod-validator';
import { DatabaseDescriptor } from '@sqlite-engine/sdk';
import { endTime, startTime } from 'hono/timing';
import { z } from 'zod';

/**
 * Endpoint for retrieving the size of the binary contents of a Database.
 *
 * @returns `ApiResponse` containing the size of the Database.
 */
export const GetDatabaseSizeHandler = factory.createHandlers(
  zValidator(
    'param',
    z.object({
      database: z.string(),
    }),
  ),

  (c, next) =>
    auth({
      resource: new DatabaseDescriptor({
        id: c.req.valid('param').database,
      }),
    })(c, next),

  async (c) => {
    const { database: databaseIdentifier } = c.req.valid('param');

    const trace = c.get('trace');

    const descriptor = new DatabaseDescriptor({
      id: databaseIdentifier,
    });

    startTime(c, 'processing');

    const size = await c.env.storage.getSize(descriptor, { trace });

    endTime(c, 'processing');

    const res: ApiResponse<number> = {
      data: size,
      error: null,
    };

    return c.json<typeof res>(res);
  },
);
