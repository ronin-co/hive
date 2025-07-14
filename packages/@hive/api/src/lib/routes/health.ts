import { endTime, startTime } from 'hono/timing';
import { factory } from '@/lib/factory';
import type { ApiResponse } from '@/lib/response';

export const GetHealth = factory.createHandlers((c) => {
  startTime(c, 'processing');

  const res: ApiResponse = {
    data: null,
    error: null,
  };

  endTime(c, 'processing');

  return c.json<ApiResponse>(res);
});
