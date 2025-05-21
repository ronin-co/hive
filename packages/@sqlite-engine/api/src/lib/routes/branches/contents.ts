import type { ApiResponse } from '@/index';
import { factory } from '@/lib/factory';
import { auth } from '@/lib/middleware';
import { zValidator } from '@hono/zod-validator';
import {
  BranchDescriptor,
  DatabaseDescriptor,
  type SerializedBranchDescriptor,
} from '@sqlite-engine/sdk';
import { endTime, startTime } from 'hono/timing';
import { z } from 'zod';

/**
 * Endpoint for retrieving the binary contents of a Branch.
 *
 * @returns Response containing the binary contents of the Branch.
 */
export const GetBranchContentsHandler = factory.createHandlers(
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

    const contents = await c.env.storage.getContents(descriptor, { trace });

    endTime(c, 'processing');

    return c.body(contents.buffer as ArrayBuffer, {
      status: 200,
      statusText: 'OK',
      headers: {
        'Content-Type': 'application/octet-stream',
        'Content-Disposition': `attachment; filename=${databaseIdentifier}-${branchIdentifier}.sqlite`,
      },
    });
  },
);

/**
 * Endpoint for replacing the binary contents of a Branch.
 *
 * @returns `ApiResponse` containing the details of the updated Branch.
 */
export const SetBranchContentsHandler = factory.createHandlers(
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

    const contents = new Uint8Array(await c.req.arrayBuffer());

    const descriptor = new BranchDescriptor({
      id: branchIdentifier,
      database: new DatabaseDescriptor({
        id: databaseIdentifier,
      }),
    });

    startTime(c, 'processing');

    await c.env.storage.setContents(descriptor, contents, { trace });

    endTime(c, 'processing');

    const res: ApiResponse<SerializedBranchDescriptor> = {
      data: descriptor.toJSON(),
      error: null,
    };

    return c.json<typeof res>(res);
  },
);
