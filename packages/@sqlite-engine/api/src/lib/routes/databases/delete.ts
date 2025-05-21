import type { ApiResponse } from '@/index';
import { factory } from '@/lib/factory';
import { auth } from '@/lib/middleware';
import { zValidator } from '@hono/zod-validator';
import { DatabaseDescriptor } from '@sqlite-engine/sdk';
import { endTime, startTime } from 'hono/timing';
import { z } from 'zod';

/**
 * Endpoint for deleting a Database.
 *
 * @returns `ApiResponse` containing `null`, since the Database is deleted.
 */
export const DeleteDatabaseHandler = factory.createHandlers(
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

    await c.env.storage.delete(descriptor, { trace });

    endTime(c, 'processing');

    const res: ApiResponse<null> = {
      data: null,
      error: null,
    };

    return c.json<typeof res>(res);
  },
);
