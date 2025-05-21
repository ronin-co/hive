import type { ApiResponse } from '@/index';
import { factory } from '@/lib/factory';
import { auth } from '@/lib/middleware';
import { endTime } from 'hono/timing';
import { startTime } from 'hono/timing';

export * from '@/lib/routes/databases/contents';
export * from '@/lib/routes/databases/create';
export * from '@/lib/routes/databases/delete';
export * from '@/lib/routes/databases/details';
export * from '@/lib/routes/databases/free';
export * from '@/lib/routes/databases/hash';
export * from '@/lib/routes/databases/list';
export * from '@/lib/routes/databases/query';
export * from '@/lib/routes/databases/size';
export * from '@/lib/routes/databases/snapshot';
export * from '@/lib/routes/databases/branch';

export * from '@/lib/routes/snapshots/contents';
export * from '@/lib/routes/snapshots/create';
export * from '@/lib/routes/snapshots/delete';
export * from '@/lib/routes/snapshots/details';
export * from '@/lib/routes/snapshots/free';
export * from '@/lib/routes/snapshots/hash';
export * from '@/lib/routes/snapshots/list';
export * from '@/lib/routes/snapshots/query';
export * from '@/lib/routes/snapshots/size';
export * from '@/lib/routes/snapshots/restore';

export * from '@/lib/routes/branches/contents';
export * from '@/lib/routes/branches/create';
export * from '@/lib/routes/branches/delete';
export * from '@/lib/routes/branches/details';
export * from '@/lib/routes/branches/free';
export * from '@/lib/routes/branches/hash';
export * from '@/lib/routes/branches/list';
export * from '@/lib/routes/branches/query';
export * from '@/lib/routes/branches/size';
export * from '@/lib/routes/branches/merge';

/**
 * Endpoint returning basic details about the instance.
 *
 * Requires authentication.
 *
 * @returns `ApiResponse` containing basic details about the instance.
 */
export const IndexHandler = factory.createHandlers(
  auth({ resource: null }),

  (c) => {
    startTime(c, 'processing');

    const res: ApiResponse = {
      data: null,
      error: null,
    };

    endTime(c, 'processing');

    return c.json<ApiResponse>(res);
  },
);
