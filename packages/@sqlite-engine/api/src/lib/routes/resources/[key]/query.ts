import { type ApiResponse, auth } from '@/index';
import { factory } from '@/lib/factory';
import { resource } from '@/lib/middleware/lib/resource';
import {
  type Query,
  QuerySchema,
  RequestError,
  type SerializedSelector,
} from '@sqlite-engine/sdk';
import { endTime, startTime } from 'hono/timing';
import { z } from 'zod';

export const QueryResource = factory.createHandlers(
  resource(),

  (c, next) =>
    auth({
      resource: c.get('resource')!,
    })(c, next),

  async (c) => {
    const trace = c.get('trace');
    const selector = c.get('resource')!;

    startTime(c, 'processing');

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

    const results = await c.env.storage.query(selector, body.query, { trace });

    endTime(c, 'processing');

    const res: ApiResponse<{
      resource: {
        selector: SerializedSelector;
        key: string;
      };
      results: typeof results;
    }> = {
      data: {
        resource: {
          selector: selector.toJSON(),
          key: selector.key,
        },
        results,
      },
      error: null,
    };

    return c.json<typeof res>(res);
  },
);
