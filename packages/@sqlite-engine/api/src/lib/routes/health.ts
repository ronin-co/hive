import { endTime, startTime } from 'hono/timing';
import type { ApiResponse } from '@/index';
import { factory } from '@/lib/factory';

export const GetHealth = factory.createHandlers((c) => {
  startTime(c, 'processing');

  const res: ApiResponse = {
    data: null,
    error: null,
  };

  endTime(c, 'processing');

  return c.json<ApiResponse>(res);
});
