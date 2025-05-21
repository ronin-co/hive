import type { ApiResponse } from '@/index';
import { factory } from '@/lib/factory';
import { auth } from '@/lib/middleware';
import { zValidator } from '@hono/zod-validator';
import {
  DatabaseDescriptor,
  SQLITE_FIXTURE,
  type SerializedDatabaseDescriptor,
} from '@sqlite-engine/sdk';
import { endTime, startTime } from 'hono/timing';
import { z } from 'zod';

/**
 * Endpoint for creating a new Database.
 *
 * @returns `ApiResponse` containing the details of the created Database.
 */
export const CreateDatabaseHandler = factory.createHandlers(
  zValidator(
    'form',
    z.object({
      id: z.string(),
      contents: z.instanceof(File).optional(),
    }),
  ),

  auth({ resource: null }),

  async (c) => {
    const { id: databaseIdentifier, contents: databaseContents } = c.req.valid('form');

    const trace = c.get('trace');

    const descriptor = new DatabaseDescriptor({
      id: databaseIdentifier,
    });

    startTime(c, 'processing');

    const contents = databaseContents
      ? await databaseContents.arrayBuffer()
      : SQLITE_FIXTURE;

    await c.env.storage.create(descriptor, new Uint8Array(contents), { trace });

    endTime(c, 'processing');

    const res: ApiResponse<SerializedDatabaseDescriptor> = {
      data: descriptor.toJSON(),
      error: null,
    };

    return c.json<typeof res>(res);
  },
);
