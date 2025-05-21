import type { ApiResponse } from '@/index';
import { factory } from '@/lib/factory';
import { auth } from '@/lib/middleware';
import { zValidator } from '@hono/zod-validator';
import { DatabaseDescriptor, SnapshotDescriptor } from '@sqlite-engine/sdk';
import { endTime, startTime } from 'hono/timing';
import { z } from 'zod';

/**
 * Endpoint for restoring a Snapshot of a Database.
 *
 * @returns `ApiResponse`.
 */
export const RestoreSnapshotHandler = factory.createHandlers(
  zValidator('param', z.object({ database: z.string(), snapshot: z.string() })),

  (c, next) =>
    auth({
      resource: new DatabaseDescriptor({
        id: c.req.valid('param').database,
      }),
    })(c, next),

  async (c) => {
    const { database: databaseIdentifier, snapshot: snapshotIdentifier } =
      c.req.valid('param');

    const trace = c.get('trace');

    const descriptor = new SnapshotDescriptor({
      id: snapshotIdentifier,
      database: {
        id: databaseIdentifier,
      },
    });

    startTime(c, 'processing');

    await c.env.storage.restore(descriptor, descriptor.database, { trace });

    endTime(c, 'processing');

    const res: ApiResponse<null> = {
      data: null,
      error: null,
    };

    return c.json<typeof res>(res);
  },
);
