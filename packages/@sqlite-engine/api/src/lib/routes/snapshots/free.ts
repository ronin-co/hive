import type { ApiResponse } from '@/index';
import { factory } from '@/lib/factory';
import { auth } from '@/lib/middleware';
import { zValidator } from '@hono/zod-validator';
import { DatabaseDescriptor, SnapshotDescriptor } from '@sqlite-engine/sdk';
import { endTime, startTime } from 'hono/timing';
import { z } from 'zod';

/**
 * Endpoint for freeing a Snapshot.
 *
 * @returns `ApiResponse` containing `null`.
 */
export const FreeSnapshotHandler = factory.createHandlers(
  zValidator(
    'param',
    z.object({
      database: z.string(),
      snapshot: z.string(),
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

    const trace = c.get('trace');

    const descriptor = new SnapshotDescriptor({
      id: snapshotIdentifier,
      database: new DatabaseDescriptor({
        id: databaseIdentifier,
      }),
    });

    startTime(c, 'processing');

    await c.env.storage.free(descriptor, { trace });

    endTime(c, 'processing');

    const res: ApiResponse<null> = {
      data: null,
      error: null,
    };

    return c.json<typeof res>(res);
  },
);
