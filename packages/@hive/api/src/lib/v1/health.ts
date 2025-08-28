import { factory } from '@hive/server/factory';
import { endTime, startTime } from 'hono/timing';
import { describeRoute } from 'hono-openapi';
import { resolver } from 'hono-openapi/zod';
import { z } from 'zod';
import type { ApiResponse } from '@/response';

export const GetHealthResponseSchema = z.object({
  data: z.null(),
  error: z.null(),
});

export const GetHealth = factory.createHandlers(
  describeRoute({
    description: 'Healthcheck endpoint, does not require authorization.',
    tags: ['General'],
    responses: {
      200: {
        description: 'Successful',
        content: {
          'application/json': {
            schema: resolver(GetHealthResponseSchema),
          },
        },
      },
    },
  }),

  (c) => {
    startTime(c, 'processing');

    const res: ApiResponse<z.infer<typeof GetHealthResponseSchema>['data']> = {
      data: null,
      error: null,
    };

    endTime(c, 'processing');

    return c.json<ApiResponse>(res);
  },
);
