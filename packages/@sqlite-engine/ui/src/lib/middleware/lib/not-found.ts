import type { Bindings, Variables } from '@/lib/factory';
import type { Context } from 'hono';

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
