import type { ApiResponse } from '@/index';
import { factory } from '@/lib/factory';
import { auth } from '@/lib/middleware';
import { zValidator } from '@hono/zod-validator';
import { DatabaseDescriptor } from '@sqlite-engine/sdk';
import { endTime, startTime } from 'hono/timing';
import { z } from 'zod';

/**
 * Endpoint for retrieving the hash of the binary contents of a Database.
 *
 * @returns `ApiResponse` containing the hash of the Database.
 */
export const GetDatabaseHashHandler = factory.createHandlers(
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

    const hash = await c.env.storage.getHash(descriptor, { trace });

    endTime(c, 'processing');

    const res: ApiResponse<string> = {
      data: hash,
      error: null,
    };

    return c.json<typeof res>(res);
  },
);
