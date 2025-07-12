import type { Context } from 'hono';
import type { Bindings, Variables } from '@/lib/factory';

export const NotFoundHandler = (
  c: Context<{ Bindings: Bindings; Variables: Variables }>,
) =>
  c.json(
    {
      data: null,
      error: {
        type: 'NotFoundError',
        message: 'The requested endpoint was not found.',
      },
    },
    {
      status: 404,
      statusText: 'Not Found',
    },
  );
