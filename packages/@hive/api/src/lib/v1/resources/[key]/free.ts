import { factory } from '@hive/server/factory';
import { auth, resource } from '@hive/server/middleware';
import { endTime, startTime } from 'hono/timing';
import { describeRoute } from 'hono-openapi';
import { resolver } from 'hono-openapi/zod';
import { z } from 'zod';
import type { ApiResponse } from '@/response';

export const FreeResourceResponseSchema = z.object({
  data: z.object({
    resource: z.object({
      key: z.string(),
    }),
  }),
  error: z.null(),
});

export const FreeResource = factory.createHandlers(
  describeRoute({
    description: 'Free a Resource.',
    tags: ['Resources'],
    responses: {
      200: {
        description: 'Successful',
        content: {
          'application/json': {
            schema: resolver(FreeResourceResponseSchema),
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

    await c.env.storage.free(selector, { trace });

    endTime(c, 'processing');

    const res: ApiResponse<z.infer<typeof FreeResourceResponseSchema>['data']> = {
      data: {
        resource: {
          key: selector.key,
        },
      },
      error: null,
    };

    return c.json<typeof res>(res);
  },
);
