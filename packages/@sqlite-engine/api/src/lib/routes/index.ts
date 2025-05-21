import type { ApiResponse } from '@/index';
import { factory } from '@/lib/factory';
import { auth } from '@/lib/middleware';
import { endTime } from 'hono/timing';
import { startTime } from 'hono/timing';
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
