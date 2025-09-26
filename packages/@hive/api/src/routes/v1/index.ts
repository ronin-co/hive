import { factory } from '@hive/server/factory';
import { endTime, startTime } from 'hono/timing';
import type { ApiResponse } from '@/response';

export const GetIndex = factory.createHandlers(async (c) => {
  startTime(c, 'processing');

  const version = c.get('api-version');

  // If an Auth instance is configured, check if a valid token is provided.
  if (c.env.auth) {
    startTime(c, 'auth');

    await c.env.auth.isValid(c.get('token'));

    endTime(c, 'auth');
  }

  const res: ApiResponse<{ version: string }> = {
    data: {
      version,
    },
    error: null,
  };

  endTime(c, 'processing');

  return c.json<typeof res>(res);
});
