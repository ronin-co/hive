import { RequestError } from '@hive/sdk/errors';
import type { MetadataFor, ReturnedMetadataFor } from '@hive/sdk/selector';
import { factory } from '@hive/server/factory';
import { auth, resource } from '@hive/server/middleware';
import { endTime, startTime } from 'hono/timing';
import { describeRoute } from 'hono-openapi';
import { resolver } from 'hono-openapi/zod';
import { z } from 'zod';
import type { ApiResponse } from '@/response';

export const GetResourceMetadataResponseSchema = z.object({
  data: z.object({
    resource: z.object({
      key: z.string(),
    }),
    metadata: z.record(z.string(), z.any()),
  }),
  error: z.null(),
});

/**
 * Endpoint for retrieving the metadata of a Resource.
 *
 * @returns `ApiResponse` containing the metadata of the Resource.
 */
export const GetResourceMetadata = factory.createHandlers(
  describeRoute({
    description: 'Get the metadata of a Resource.',
    tags: ['Resources'],
    responses: {
      200: {
        description: 'Successful',
        content: {
          'application/json': {
            schema: resolver(GetResourceMetadataResponseSchema),
          },
        },
      },
    },
  }),

  resource(),

  (c, next) => auth({ resource: c.get('resource')! })(c, next),

  async (c) => {
    const trace = c.get('trace');
    const selector = c.get('resource')!;

    startTime(c, 'processing');

    const metadata = await c.env.storage.getMetadata(selector, { trace });

    endTime(c, 'processing');

    const res: ApiResponse<z.infer<typeof GetResourceMetadataResponseSchema>['data']> = {
      data: {
        resource: {
          key: selector.key,
        },
        metadata,
      },
      error: null,
    };

    return c.json<typeof res>(res);
  },
);

/**
 * Endpoint for replacing the metadata of a Resource.
 *
 * @returns `ApiResponse` containing the updated metadata.
 */
export const SetResourceMetadata = factory.createHandlers(
  resource(),

  (c, next) => auth({ resource: c.get('resource')! })(c, next),

  async (c) => {
    const trace = c.get('trace');
    const selector = c.get('resource')!;

    startTime(c, 'processing');

    const contentType = (c.req.header('content-type') ?? '').toLowerCase();

    let body: { metadata: MetadataFor<typeof selector> };

    if (contentType.includes('application/json')) {
      body = z
        .object({
          metadata: z.string().transform((val) => JSON.parse(val)),
        })
        .parse(await c.req.json()) as {
        metadata: MetadataFor<typeof selector>;
      };
    } else if (contentType.includes('multipart/form-data')) {
      const form = await c.req.formData();
      const parsed = Object.fromEntries(form.entries());

      body = z
        .object({
          metadata: z.string().transform((val) => JSON.parse(val)),
        })
        .parse(parsed) as {
        metadata: MetadataFor<typeof selector>;
      };
    } else {
      throw new RequestError(
        'Content-Type must be one of `application/json` or `multipart/form-data`.',
        {
          status: 415,
          statusText: 'Unsupported Media Type',
        },
      );
    }

    const metadata = await c.env.storage.setMetadata(selector, body.metadata, { trace });

    endTime(c, 'processing');

    const res: ApiResponse<{
      resource: {
        key: string;
      };
      metadata: ReturnedMetadataFor<typeof selector>;
    }> = {
      data: {
        resource: {
          key: selector.key,
        },
        metadata,
      },
      error: null,
    };

    return c.json<typeof res>(res);
  },
);
