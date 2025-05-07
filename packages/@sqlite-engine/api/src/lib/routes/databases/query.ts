import type { ApiResponse } from '@/index';
import { factory } from '@/lib/factory';
import { auth } from '@/lib/middleware';
import { zValidator } from '@hono/zod-validator';
import { DatabaseDescriptor, QuerySchema } from '@sqlite-engine/sdk';
import { endTime, startTime } from 'hono/timing';
import { z } from 'zod';

/**
 * Endpoint for querying a Datbase.
 *
 * @returns `ApiResponse` containing the results of the executed Query.
 */
export const QueryDatabaseHandler = factory.createHandlers(
  zValidator(
    'param',
    z.object({
      database: z.string(),
    }),
  ),

  zValidator(
    'json',
    z.object({
      query: QuerySchema,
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
    const { query } = c.req.valid('json');

    const trace = c.get('trace');

    const descriptor = new DatabaseDescriptor({
      id: databaseIdentifier,
    });

    startTime(c, 'processing');

    const results = await c.env.storage.query(descriptor, query, { trace });

    endTime(c, 'processing');

    const res: ApiResponse<typeof results> = {
      data: results,
      error: null,
    };

    return c.json<typeof res>(res);
  },
);
