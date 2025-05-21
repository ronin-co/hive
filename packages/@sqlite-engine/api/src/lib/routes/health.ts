import type { ApiResponse } from '@/index';
import { factory } from '@/lib/factory';
import { endTime, startTime } from 'hono/timing';

/**
 * Endpoint for performing healthchecks against.
 *
 * Does explicitly not require authentication.
 *
 * @returns Empty `ApiResponse`.
 */
export const HealthHandler = factory.createHandlers((c) => {
  startTime(c, 'processing');

  const res: ApiResponse = {
    data: null,
    error: null,
  };

  endTime(c, 'processing');

  return c.json<ApiResponse>(res);
});
