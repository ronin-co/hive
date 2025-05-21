import type { ApiResponse } from '@/index';
import { factory } from '@/lib/factory';
import { auth } from '@/lib/middleware';
import { zValidator } from '@hono/zod-validator';
import {
  BranchDescriptor,
  DatabaseDescriptor,
  SQLITE_FIXTURE,
  type SerializedBranchDescriptor,
} from '@sqlite-engine/sdk';
import { endTime, startTime } from 'hono/timing';
import { z } from 'zod';

/**
 * Endpoint for creating a new Branch.
 *
 * @returns `ApiResponse` containing the details of the created Branch.
 */
export const CreateBranchHandler = factory.createHandlers(
  zValidator(
    'param',
    z.object({
      database: z.string(),
    }),
  ),

  zValidator(
    'form',
    z.object({
      id: z.string(),
      contents: z.instanceof(File).optional(),
    }),
  ),

  auth({ resource: null }),

  async (c) => {
    const { database: databaseIdentifier } = c.req.valid('param');
    const { id: branchIdentifier, contents: branchContents } = c.req.valid('form');

    const trace = c.get('trace');

    const descriptor = new BranchDescriptor({
      id: branchIdentifier,
      database: new DatabaseDescriptor({
        id: databaseIdentifier,
      }),
    });

    startTime(c, 'processing');

    const contents = branchContents ? await branchContents.arrayBuffer() : SQLITE_FIXTURE;

    await c.env.storage.create(descriptor, new Uint8Array(contents), { trace });

    endTime(c, 'processing');

    const res: ApiResponse<SerializedBranchDescriptor> = {
      data: descriptor.toJSON(),
      error: null,
    };

    return c.json<typeof res>(res);
  },
);
