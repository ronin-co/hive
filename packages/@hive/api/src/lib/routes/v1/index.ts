import { factory } from '@hive/server/factory';
import { auth } from '@hive/server/middleware';
import { endTime, startTime } from 'hono/timing';
import type { ApiResponse } from '@/lib/response';
import { version } from '~/package.json';

export const GetInstanceDetails = factory.createHandlers(
  auth({ resource: null }),

  (c) => {
    startTime(c, 'processing');

    const res: ApiResponse<{ versions: { api: string } }> = {
      data: {
        versions: {
          api: version,
        },
      },
      error: null,
    };

    endTime(c, 'processing');

    return c.json<typeof res>(res);
  },
);
