import { factory } from '@hive/server/factory';
import { auth, resource } from '@hive/server/middleware';
import { endTime, startTime } from 'hono/timing';
import { describeRoute } from 'hono-openapi';
import { resolver } from 'hono-openapi/zod';
import { z } from 'zod';
import type { ApiResponse } from '@/response';

export const GetResourceDetailsResponseSchema = z.object({
  data: z.object({
    resource: z.object({
      key: z.string(),
    }),
  }),
  error: z.null(),
});

export const GetResourceDetails = factory.createHandlers(
  describeRoute({
    description: 'Get the details of a Resource.',
    tags: ['Resources'],
    responses: {
      200: {
        description: 'Successful',
        content: {
          'application/json': {
            schema: resolver(GetResourceDetailsResponseSchema),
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

    await c.env.storage.get(selector, { trace });

    endTime(c, 'processing');

    const res: ApiResponse<z.infer<typeof GetResourceDetailsResponseSchema>['data']> = {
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

export const DeleteResourceResponseSchema = z.object({
  data: z.object({
    resource: z.object({
      key: z.string(),
    }),
  }),
  error: z.null(),
});

export const DeleteResource = factory.createHandlers(
  describeRoute({
    description: 'Delete a Resource.',
    tags: ['Resources'],
    responses: {
      200: {
        description: 'Successful',
        content: {
          'application/json': {
            schema: resolver(DeleteResourceResponseSchema),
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

    await c.env.storage.delete(selector, { trace });

    endTime(c, 'processing');

    const res: ApiResponse<z.infer<typeof DeleteResourceResponseSchema>['data']> = {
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
