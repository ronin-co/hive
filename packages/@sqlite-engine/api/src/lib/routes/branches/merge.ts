import type { ApiResponse } from '@/index';
import { factory } from '@/lib/factory';
import { auth } from '@/lib/middleware';
import { zValidator } from '@hono/zod-validator';
import { BranchDescriptor, DatabaseDescriptor } from '@sqlite-engine/sdk';
import { endTime, startTime } from 'hono/timing';
import { z } from 'zod';

/**
 * Endpoint for merging a Branch into a Database.
 *
 * @returns `ApiResponse`.
 */
export const MergeBranchHandler = factory.createHandlers(
  zValidator('param', z.object({ database: z.string(), branch: z.string() })),

  (c, next) =>
    auth({
      resource: new DatabaseDescriptor({
        id: c.req.valid('param').database,
      }),
    })(c, next),

  async (c) => {
    const { database: databaseIdentifier, branch: branchIdentifier } =
      c.req.valid('param');

    const trace = c.get('trace');

    const descriptor = new BranchDescriptor({
      id: branchIdentifier,
      database: {
        id: databaseIdentifier,
      },
    });

    startTime(c, 'processing');

    await c.env.storage.merge(descriptor, descriptor.database, { trace });

    endTime(c, 'processing');

    const res: ApiResponse<null> = {
      data: null,
      error: null,
    };

    return c.json<typeof res>(res);
  },
);
