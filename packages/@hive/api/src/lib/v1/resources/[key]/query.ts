import { InvalidSelectorError, RequestError } from '@hive/sdk/errors';
import { type Query, QuerySchema } from '@hive/sdk/query';
import type { Selector } from '@hive/sdk/selector';
import { factory } from '@hive/server/factory';
import { auth, resource } from '@hive/server/middleware';
import { endTime, startTime } from 'hono/timing';
import { z } from 'zod';
import type { ApiResponse } from '@/response';

export const QueryResource = factory.createHandlers(
  resource(),

  (c, next) => auth({ resource: c.get('resource')! })(c, next),

  async (c) => {
    const trace = c.get('trace');
    const selector = c.get('resource')!;

    startTime(c, 'processing');

    // Throw an `InvalidSelectorError` if an invalid Selector was provided.
    if (!['database', 'snapshot', 'branch'].includes(selector.type))
      throw new InvalidSelectorError(selector);

    const contentType = (c.req.header('content-type') ?? '').toLowerCase();

    let body: { query: Query };

    if (contentType.includes('application/json')) {
      body = z
        .object({
          query: QuerySchema,
        })
        .parse(await c.req.json());
    } else if (contentType.includes('multipart/form-data')) {
      const form = await c.req.formData();
      const parsed = Object.fromEntries(form.entries());

      body = z
        .object({
          query: z.string().transform((val) => QuerySchema.parse(JSON.parse(val))),
        })
        .parse(parsed);
    } else {
      throw new RequestError(
        'Content-Type must be one of `application/json` or `multipart/form-data`.',
        {
          status: 415,
          statusText: 'Unsupported Media Type',
        },
      );
    }

    const results = await c.env.storage.query(
      selector as Selector<'database' | 'snapshot' | 'branch'>,
      body.query,
      { trace },
    );

    endTime(c, 'processing');

    const res: ApiResponse<{
      resource: {
        key: string;
      };
      results: typeof results;
    }> = {
      data: {
        resource: {
          key: selector.key,
        },
        results,
      },
      error: null,
    };

    return c.json<typeof res>(res);
  },
);
