import { factory } from '@hive/server/factory';
import { auth } from '@hive/server/middleware';
import { endTime, startTime } from 'hono/timing';
import { describeRoute } from 'hono-openapi';
import { resolver } from 'hono-openapi/zod';
import z from 'zod';
import type { ApiResponse } from '@/response';
import { version } from '~/package.json';

export const GetInstanceDetailsResponseSchema = z.object({
  data: z.object({
    versions: z.object({
      api: z.string(),
    }),
  }),
  error: z.null(),
});

export const GetInstanceDetails = factory.createHandlers(
  describeRoute({
    description: 'Get basic information about the instance.',
    tags: ['General'],
    responses: {
      200: {
        description: 'Successful',
        content: {
          'application/json': {
            schema: resolver(GetInstanceDetailsResponseSchema),
          },
        },
      },
    },
  }),

  auth({ resource: null }),

  (c) => {
    startTime(c, 'processing');

    const res: ApiResponse<z.infer<typeof GetInstanceDetailsResponseSchema>['data']> = {
      data: {
        versions: {
          api: version,
        },
      },
      error: null,
    };

    endTime(c, 'processing');

    return c.json<typeof res>(res);
  },
);
