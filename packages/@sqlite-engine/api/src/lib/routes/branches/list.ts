import type { ApiResponse } from '@/index';
import { factory } from '@/lib/factory';
import { auth } from '@/lib/middleware';
import { zValidator } from '@hono/zod-validator';
import {
  DatabaseDescriptor,
  type SerializedResourceDescriptor,
} from '@sqlite-engine/sdk';
import { endTime, startTime } from 'hono/timing';
import { z } from 'zod';

/**
 * Endpoint for listing all Branches of a Database.
 *
 * @returns `ApiResponse` containing the list of serialized Branch descriptors.
 */
export const ListBranchesHandler = factory.createHandlers(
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

    startTime(c, 'processing');

    const branches = await c.env.storage.list(
      { type: 'branch', database: { id: databaseIdentifier } },
      { trace },
    );

    endTime(c, 'processing');

    const res: ApiResponse<Array<SerializedResourceDescriptor>> = {
      data: branches,
      error: null,
    };

    return c.json<typeof res>(res);
  },
);
