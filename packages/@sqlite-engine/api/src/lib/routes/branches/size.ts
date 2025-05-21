import type { ApiResponse } from '@/index';
import { factory } from '@/lib/factory';
import { auth } from '@/lib/middleware';
import { zValidator } from '@hono/zod-validator';
import { BranchDescriptor, DatabaseDescriptor } from '@sqlite-engine/sdk';
import { endTime, startTime } from 'hono/timing';
import { z } from 'zod';

/**
 * Endpoint for retrieving the size of the binary contents of a Branch.
 *
 * @returns `ApiResponse` containing the size of the Branch.
 */
export const GetBranchSizeHandler = factory.createHandlers(
  zValidator(
    'param',
    z.object({
      database: z.string(),
      branch: z.string(),
    }),
  ),

  (c, next) =>
    auth({
      resource: new BranchDescriptor({
        id: c.req.valid('param').branch,
        database: new DatabaseDescriptor({
          id: c.req.valid('param').database,
        }),
      }),
    })(c, next),

  async (c) => {
    const { database: databaseIdentifier, branch: branchIdentifier } =
      c.req.valid('param');

    const trace = c.get('trace');

    const descriptor = new BranchDescriptor({
      id: branchIdentifier,
      database: new DatabaseDescriptor({
        id: databaseIdentifier,
      }),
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
