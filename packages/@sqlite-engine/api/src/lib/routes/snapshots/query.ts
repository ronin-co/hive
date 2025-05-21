import type { ApiResponse } from '@/index';
import { factory } from '@/lib/factory';
import { auth } from '@/lib/middleware';
import { zValidator } from '@hono/zod-validator';
import { DatabaseDescriptor, QuerySchema, SnapshotDescriptor } from '@sqlite-engine/sdk';
import { endTime, startTime } from 'hono/timing';
import { z } from 'zod';

/**
 * Endpoint for querying a Snapshot.
 *
 * @returns `ApiResponse` containing the results of the executed Query.
 */
export const QuerySnapshotHandler = factory.createHandlers(
  zValidator(
    'param',
    z.object({
      database: z.string(),
      snapshot: z.string(),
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
      resource: new SnapshotDescriptor({
        id: c.req.valid('param').snapshot,
        database: new DatabaseDescriptor({
          id: c.req.valid('param').database,
        }),
      }),
    })(c, next),

  async (c) => {
    const { database: databaseIdentifier, snapshot: snapshotIdentifier } =
      c.req.valid('param');

    const { query } = c.req.valid('json');
    const trace = c.get('trace');

    const descriptor = new SnapshotDescriptor({
      id: snapshotIdentifier,
      database: new DatabaseDescriptor({
        id: databaseIdentifier,
      }),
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
