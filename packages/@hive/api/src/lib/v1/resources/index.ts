import type { DatabaseMetadata } from '@hive/sdk/database';
import { RequestError } from '@hive/sdk/errors';
import type { NamespaceMetadata } from '@hive/sdk/namespace';
import { Selector } from '@hive/sdk/selector';
import { SQLITE_FIXTURE } from '@hive/sdk/sqlite';
import { factory } from '@hive/server/factory';
import { auth, parseTokenCookie } from '@hive/server/middleware';
import { endTime, startTime } from 'hono/timing';
import { describeRoute } from 'hono-openapi';
import { resolver } from 'hono-openapi/zod';
import { z } from 'zod';
import type { ApiResponse } from '@/response';

export const ListResourcesResponseSchema = z.object({
  data: z.object({
    resources: z.array(z.string()),
  }),
  error: z.null(),
});

export const ListResources = factory.createHandlers(
  describeRoute({
    description: 'List all resources.',
    tags: ['Resources'],
    responses: {
      200: {
        description: 'Successful',
        content: {
          'application/json': {
            schema: resolver(ListResourcesResponseSchema),
          },
        },
      },
    },
  }),

  auth({ resource: null }),

  async (c) => {
    const trace = c.get('trace');

    startTime(c, 'processing');

    const resources = await c.env.storage
      .list({
        parent: null,
        trace,
      })
      .then((res) => res.map(({ key }) => key));

    endTime(c, 'processing');

    const res: ApiResponse<z.infer<typeof ListResourcesResponseSchema>['data']> = {
      data: {
        resources,
      },
      error: null,
    };

    return c.json<typeof res>(res);
  },
);

export const CreateResourceResponseSchema = z.object({
  data: z.object({
    resource: z.object({
      key: z.string(),
    }),
  }),
  error: z.null(),
});

export const CreateResource = factory.createHandlers(
  describeRoute({
    description: 'Create a new resource.',
    tags: ['Resources'],
    responses: {
      200: {
        description: 'Successful',
        content: {
          'application/json': {
            schema: resolver(CreateResourceResponseSchema),
          },
        },
      },
    },
  }),

  async (c) => {
    const trace = c.get('trace');

    startTime(c, 'processing');

    const contentType = (c.req.header('content-type') ?? '').toLowerCase();

    let body: {
      resource: Selector;
      contents?: Selector | File;
      metadata?: Omit<DatabaseMetadata, 'size'> | NamespaceMetadata;
    };

    if (contentType.includes('application/json')) {
      body = z
        .object({
          resource: z.string().transform((val) => new Selector(val)),
          contents: z
            .string()
            .transform((val) => new Selector(val))
            .optional(),
          metadata: z
            .string()
            .nullable()
            .default(null)
            .transform((val) => (val ? JSON.parse(val) : null)),
        })
        .parse(await c.req.json());
    } else if (contentType.includes('multipart/form-data')) {
      const form = await c.req.formData();
      const parsed = Object.fromEntries(form.entries());

      body = z
        .object({
          resource: z.string().transform((val) => new Selector(val)),
          contents: z
            .union([z.instanceof(File), z.string().transform((val) => new Selector(val))])
            .optional(),
          metadata: z
            .string()
            .nullable()
            .default(null)
            .transform((val) => (val ? JSON.parse(val) : null)),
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

    const resource = new Selector(body.resource);

    // Validate access to the parent Resource.
    const token =
      c.req.header('Authorization')?.replace('Bearer ', '') ??
      parseTokenCookie(c.req.header('Cookie') ?? '') ??
      null;

    await c.env.auth?.validate({
      token,
      resource: resource.parent,
    });

    const contents = body.contents
      ? body.contents instanceof File
        ? new Uint8Array(await body.contents.arrayBuffer())
        : (new Selector(body.contents) as Selector<'database' | 'snapshot' | 'branch'>)
      : SQLITE_FIXTURE;

    await c.env.storage.create(resource, {
      contents,
      metadata: body.metadata,
      trace,
    });

    endTime(c, 'processing');

    const res: ApiResponse<z.infer<typeof CreateResourceResponseSchema>['data']> = {
      data: {
        resource: {
          key: resource.key,
        },
      },
      error: null,
    };

    return c.json<typeof res>(res);
  },
);
