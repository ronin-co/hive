import type { DatabaseMetadata } from '@hive/sdk/database';
import { BadRequestError } from '@hive/sdk/errors';
import type { NamespaceMetadata } from '@hive/sdk/namespace';
import { Selector } from '@hive/sdk/selector';
import { SQLITE_FIXTURE } from '@hive/sdk/sqlite';
import { factory } from '@hive/server/factory';
import { auth } from '@hive/server/middleware';
import { z } from 'zod';

export const GetResources = factory.createHandlers(
  auth({ resource: null }),

  async (c) => {
    const trace = c.get('trace');

    const resources = await c.env.storage.list({
      parent: null,
      trace,
    });

    return c.json(
      {
        data: {
          resources,
        },
        error: null,
      },
      200,
    );
  },
);

export const PostResources = factory.createHandlers(async (c) => {
  const trace = c.get('trace');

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
      })
      .parse(parsed);
  } else {
    throw new BadRequestError(
      'Content-Type must be one of `application/json` or `multipart/form-data`.',
    );
  }

  const resource = new Selector(body.resource);

  // Validate access to the parent Resource.
  await c.env.auth?.hasAccess(c.get('token'), resource.parent);

  const contents = body.contents
    ? body.contents instanceof File
      ? new Uint8Array(await body.contents.arrayBuffer())
      : (new Selector(body.contents) as Selector<'database' | 'snapshot' | 'branch'>)
    : SQLITE_FIXTURE;

  const { metadata } = await c.env.storage.create(resource, {
    contents,
    trace,
  });

  return c.json(
    {
      data: {
        resource: {
          key: resource.key,
        },
      },
      error: null,
    },
    {
      status: 200,
      headers: {
        'X-Metadata': JSON.stringify(metadata),
      },
    },
  );
});
