import type { ApiResponse } from '@/index';
import { factory } from '@/lib/factory';
import { auth } from '@/lib/middleware';
import { endTime, startTime } from 'hono/timing';

/**
 * Endpoint for inspecting the contents of the internal cache.
 *
 * Requires authentication.
 *
 * @returns `ApiResponse` containing the contents of the internal cache.
 */
export const CacheHandler = factory.createHandlers(
  auth({ resource: null }),

  (c) => {
    startTime(c, 'processing');

    const res: ApiResponse = {
      data: [],
      error: null,
    };

    endTime(c, 'processing');

    return c.json<ApiResponse>(res);
  },
);
