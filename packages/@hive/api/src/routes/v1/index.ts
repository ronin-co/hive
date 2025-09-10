import { factory } from '@hive/server/factory';
import { auth } from '@hive/server/middleware';
import { endTime, startTime } from 'hono/timing';
import type { ApiResponse } from '@/response';

export const GetIndex = factory.createHandlers(
  auth({ resource: null }),

  (c) => {
    startTime(c, 'processing');

    const version = c.get('api-version');

    const res: ApiResponse<{ version: string }> = {
      data: {
        version,
      },
      error: null,
    };

    endTime(c, 'processing');

    return c.json<typeof res>(res);
  },
);
