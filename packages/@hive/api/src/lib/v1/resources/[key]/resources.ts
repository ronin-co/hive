import { InvalidSelectorError } from '@hive/sdk/errors';
import type { Selector } from '@hive/sdk/selector';
import { factory } from '@hive/server/factory';
import { auth, resource } from '@hive/server/middleware';
import { endTime, startTime } from 'hono/timing';
import { describeRoute } from 'hono-openapi';
import { resolver } from 'hono-openapi/zod';
import { z } from 'zod';
import type { ApiResponse } from '@/response';

export const ListChildResourcesResponseSchema = z.object({
  data: z.object({
    resource: z.object({
      key: z.string(),
    }),
    resources: z.array(z.string()),
  }),
  error: z.null(),
});

export const ListChildResources = factory.createHandlers(
  describeRoute({
    description: 'List all children of a Resource.',
    tags: ['Resources'],
    responses: {
      200: {
        description: 'Successful',
        content: {
          'application/json': {
            schema: resolver(ListChildResourcesResponseSchema),
          },
        },
      },
    },
  }),

  resource(),

  (c, next) => auth({ resource: c.get('resource')! })(c, next),

  async (c) => {
    const selector = c.get('resource')!;

    startTime(c, 'processing');

    if (!['namespace', 'database'].includes(selector.type))
      throw new InvalidSelectorError(selector);

    const resources = await c.env.storage
      .list({
        parent: selector as Selector<'namespace' | 'database'>,
      })
      .then((res) => res.map(({ key }) => key));

    endTime(c, 'processing');

    const res: ApiResponse<z.infer<typeof ListChildResourcesResponseSchema>['data']> = {
      data: {
        resource: {
          key: selector.key,
        },
        resources,
      },
      error: null,
    };

    return c.json<typeof res>(res);
  },
);
