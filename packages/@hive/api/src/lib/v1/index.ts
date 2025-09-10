import { factory } from '@hive/server/factory';
import { auth } from '@hive/server/middleware';
import { endTime, startTime } from 'hono/timing';
import type { ApiResponse } from '@/response';

// Here, we explicitly import the version from the umbrella package.
// This must be removed once packages are deployed individually.
import { version } from '../../../../../hive/package.json';

export const GetIndex = factory.createHandlers(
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
