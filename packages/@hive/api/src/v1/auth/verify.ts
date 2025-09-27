import { Selector } from '@hive/sdk/selector';
import { factory } from '@hive/server/factory';
import { zValidator } from '@hono/zod-validator';
import { endTime, startTime } from 'hono/timing';
import { z } from 'zod';

export const GetVerify = factory.createHandlers(
  zValidator(
    'query',
    z
      .object({
        scope: z.string().optional(),
      })
      .optional(),
  ),
  async (c) => {
    // If no `auth` instance is configured, resolve.
    if (!c.env.auth)
      return c.json(
        {
          data: {
            scope: null,
            expires: null,
          },
          error: null,
        },
        200,
      );

    const token = c.get('token');

    startTime(c, 'auth');

    // If a scope is provided, verify that the token has access to the scope.
    // Otherwise, verify that the token is valid.
    const credential = c.req.query('scope')
      ? await c.env.auth.hasAccess(token, new Selector(c.req.query('scope')!))
      : await c.env.auth.isValid(token);

    endTime(c, 'auth');

    return c.json(
      {
        data: {
          scope: credential.scope,
          expires: credential.expiresAt,
        },
        error: null,
      },
      200,
    );
  },
);
