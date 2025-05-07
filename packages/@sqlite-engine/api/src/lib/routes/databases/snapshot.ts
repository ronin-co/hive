import type { ApiResponse } from '@/index';
import { factory } from '@/lib/factory';
import { auth } from '@/lib/middleware';
import { zValidator } from '@hono/zod-validator';
import { DatabaseDescriptor, SnapshotDescriptor } from '@sqlite-engine/sdk';
import { endTime, startTime } from 'hono/timing';
import { z } from 'zod';

/**
 * Endpoint for creating a new Snapshot of a Database.
 *
 * @returns `ApiResponse`.
 */
export const SnapshotDatabaseHandler = factory.createHandlers(
  zValidator('json', z.object({ id: z.string() })),
  zValidator('param', z.object({ database: z.string() })),

  (c, next) =>
    auth({
      resource: new DatabaseDescriptor({
        id: c.req.valid('param').database,
      }),
    })(c, next),

  async (c) => {
    const { database: databaseIdentifier } = c.req.valid('param');
    const { id: snapshotIdentifier } = c.req.valid('json');

    const trace = c.get('trace');

    const descriptor = new SnapshotDescriptor({
      id: snapshotIdentifier,
      database: {
        id: databaseIdentifier,
      },
    });

    startTime(c, 'processing');

    await c.env.storage.snapshot(descriptor.database, descriptor, { trace });

    endTime(c, 'processing');

    const res: ApiResponse<null> = {
      data: null,
      error: null,
    };

    return c.json<typeof res>(res);
  },
);
