import type { ApiResponse } from '@/index';
import { factory } from '@/lib/factory';
import { auth } from '@/lib/middleware';
import { zValidator } from '@hono/zod-validator';
import {
  DatabaseDescriptor,
  SQLITE_FIXTURE,
  type SerializedSnapshotDescriptor,
  SnapshotDescriptor,
} from '@sqlite-engine/sdk';
import { endTime, startTime } from 'hono/timing';
import { z } from 'zod';

/**
 * Endpoint for creating a new Snapshot.
 *
 * @returns `ApiResponse` containing the details of the created Snapshot.
 */
export const CreateSnapshotHandler = factory.createHandlers(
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
    const { id: snapshotIdentifier, contents: snapshotContents } = c.req.valid('form');

    const trace = c.get('trace');

    const descriptor = new SnapshotDescriptor({
      id: snapshotIdentifier,
      database: new DatabaseDescriptor({
        id: databaseIdentifier,
      }),
    });

    startTime(c, 'processing');

    const contents = snapshotContents
      ? await snapshotContents.arrayBuffer()
      : SQLITE_FIXTURE;

    await c.env.storage.create(descriptor, new Uint8Array(contents), { trace });

    endTime(c, 'processing');

    const res: ApiResponse<SerializedSnapshotDescriptor> = {
      data: descriptor.toJSON(),
      error: null,
    };

    return c.json<typeof res>(res);
  },
);
