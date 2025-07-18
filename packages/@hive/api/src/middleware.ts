import { KNOWN_ERRORS, serializeError } from '@hive/sdk/errors';
import { UnexpectedErrorEvent } from '@hive/sdk/events';
import type { Bindings, Variables } from '@hive/server/factory';
import type { Context } from 'hono';
import type { HTTPResponseError } from 'hono/types';
import type { ApiResponse } from '@/response';

export const ErrorHandler = (
  err: Error | HTTPResponseError,
  c: Context<{ Bindings: Bindings; Variables: Variables }>,
) => {
  if (KNOWN_ERRORS.values().some((error) => err instanceof error)) {
    const status = 'status' in err ? (err.status as number) : 400;
    const statusText = 'statusText' in err ? (err.statusText as string) : 'Bad Request';

    const res: ApiResponse = {
      data: null,
      error: serializeError(err),
    };

    return c.json(res, {
      status: status as 400 | 404 | 500,
      statusText,
    });
  }

  if (!c.env.logger) console.error(err);

  c.env.logger?.error(`[api] error processing request: ${err.message}`, {
    labels: {
      component_name: 'api',
    },
    metadata: {
      trace_id: c.get('trace'),
      error: JSON.stringify(serializeError(err)),
    },
  });

  c.env.onError?.(
    new UnexpectedErrorEvent({
      trace: c.get('trace'),
      error: err,
    }),
  );

  const res: ApiResponse = {
    data: null,
    error: {
      name: 'UnexpectedException',
      message: 'An unexpected exception occurred.',
    },
  };

  return c.json(res, {
    status: 500,
    statusText: 'Internal Server Error',
  });
};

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
