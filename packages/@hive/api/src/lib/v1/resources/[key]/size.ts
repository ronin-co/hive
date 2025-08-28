import { InvalidSelectorError } from '@hive/sdk/errors';
import type { Selector } from '@hive/sdk/selector';
import { factory } from '@hive/server/factory';
import { auth, resource } from '@hive/server/middleware';
import { endTime, startTime } from 'hono/timing';
import { describeRoute } from 'hono-openapi';
import { resolver } from 'hono-openapi/zod';
import { z } from 'zod';
import type { ApiResponse } from '@/response';

export const GetResourceSizeResponseSchema = z.object({
  data: z.object({
    resource: z.object({
      key: z.string(),
    }),
    size: z.number(),
  }),
  error: z.null(),
});

/**
 * Endpoint for retrieving the size of a Resource.
 *
 * @returns `ApiResponse` containing the size of the Resource.
 */
export const GetResourceSize = factory.createHandlers(
  describeRoute({
    description: 'Get the size of a Resource.',
    tags: ['Resources'],
    responses: {
      200: {
        description: 'Successful',
        content: {
          'application/json': {
            schema: resolver(GetResourceSizeResponseSchema),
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

    if (!['database', 'snapshot', 'branch'].includes(selector.type))
      throw new InvalidSelectorError(selector);

    const size = await c.env.storage.getSize(
      selector as Selector<'database' | 'snapshot' | 'branch'>,
      { trace },
    );

    endTime(c, 'processing');
    const res: ApiResponse<z.infer<typeof GetResourceSizeResponseSchema>['data']> = {
      data: {
        resource: {
          key: selector.key,
        },
        size,
      },
      error: null,
    };

    return c.json<typeof res>(res);
  },
);
