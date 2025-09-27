import { factory } from '@hive/server/factory';
import { endTime, startTime } from 'hono/timing';

export const GetValidate = factory.createHandlers(async (c) => {
  // If no `auth` instance is configured, resolve.
  if (!c.env.auth)
    return c.json(
      {
        data: {
          valid: true,
          expires: null,
        },
        error: null,
      },
      200,
    );

  const token = c.get('token');

  startTime(c, 'auth');

  // Validate the provided token.
  const credential = await c.env.auth.isValid(token);

  endTime(c, 'auth');

  return c.json(
    {
      data: {
        valid: true,
        expires: credential.expiresAt,
      },
      error: null,
    },
    200,
  );
});
