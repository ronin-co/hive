import type { ApiResponse } from '@/index';
import { factory } from '@/lib/factory';
import { auth } from '@/lib/middleware';
import { zValidator } from '@hono/zod-validator';
import {
  DatabaseDescriptor,
  type SerializedSnapshotDescriptor,
  SnapshotDescriptor,
} from '@sqlite-engine/sdk';
import { endTime, startTime } from 'hono/timing';
import { z } from 'zod';

/**
 * Endpoint for retrieving the binary contents of a Snapshot.
 *
 * @returns Response containing the binary contents of the Snapshot.
 */
export const GetSnapshotContentsHandler = factory.createHandlers(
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

    const contents = await c.env.storage.getContents(descriptor, { trace });

    endTime(c, 'processing');

    return c.body(contents.buffer as ArrayBuffer, {
      status: 200,
      statusText: 'OK',
      headers: {
        'Content-Type': 'application/octet-stream',
        'Content-Disposition': `attachment; filename=${databaseIdentifier}-${snapshotIdentifier}.sqlite`,
      },
    });
  },
);

/**
 * Endpoint for replacing the binary contents of a Snapshot.
 *
 * @returns `ApiResponse` containing the details of the updated Snapshot.
 */
export const SetSnapshotContentsHandler = factory.createHandlers(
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

    const contents = new Uint8Array(await c.req.arrayBuffer());
    const trace = c.get('trace');

    const descriptor = new SnapshotDescriptor({
      id: snapshotIdentifier,
      database: new DatabaseDescriptor({
        id: databaseIdentifier,
      }),
    });

    startTime(c, 'processing');

    await c.env.storage.setContents(descriptor, contents, { trace });

    endTime(c, 'processing');

    const res: ApiResponse<SerializedSnapshotDescriptor> = {
      data: descriptor.toJSON(),
      error: null,
    };

    return c.json<typeof res>(res);
  },
);
