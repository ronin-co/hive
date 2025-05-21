import { type ApiResponse, auth } from '@/index';
import { factory } from '@/lib/factory';
import { SerializedSelectorSchema } from '@/lib/selector';
import {
  RequestError,
  SQLITE_FIXTURE,
  Selector,
  type SerializedSelector,
} from '@sqlite-engine/sdk';
import { endTime } from 'hono/timing';
import { startTime } from 'hono/timing';
import { z } from 'zod';

export const ListResources = factory.createHandlers(
  auth({ resource: null }),

  async (c) => {
    const trace = c.get('trace');

    startTime(c, 'processing');

    const resources = await c.env.storage.list({
      parent: null,
      trace,
    });

    endTime(c, 'processing');

    const res: ApiResponse<{ resources: Array<SerializedSelector> }> = {
      data: {
        resources,
      },
      error: null,
    };

    return c.json<typeof res>(res);
  },
);

export const CreateResource = factory.createHandlers(async (c) => {
  const trace = c.get('trace');

  startTime(c, 'processing');

  const contentType = (c.req.header('content-type') ?? '').toLowerCase();

  let body: {
    resource: SerializedSelector;
    contents?: SerializedSelector | File;
  };

  if (contentType.includes('application/json')) {
    body = z
      .object({
        resource: SerializedSelectorSchema,
        contents: SerializedSelectorSchema.optional(),
      })
      .parse(await c.req.json());
  } else if (contentType.includes('multipart/form-data')) {
    const form = await c.req.formData();
    const parsed = Object.fromEntries(form.entries());

    body = z
      .object({
        resource: z
          .string()
          .transform((val) => SerializedSelectorSchema.parse(JSON.parse(val))),
        contents: z
          .union([
            z.instanceof(File),
            z
              .string()
              .transform((val) => SerializedSelectorSchema.parse(JSON.parse(val))),
          ])
          .optional(),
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

  const contents = body.contents
    ? body.contents instanceof File
      ? new Uint8Array(await body.contents.arrayBuffer())
      : new Selector(body.contents)
    : SQLITE_FIXTURE;

  await c.env.storage.create(resource, contents, { trace });

  endTime(c, 'processing');

  const res: ApiResponse<{ resource: { selector: SerializedSelector; key: string } }> = {
    data: {
      resource: {
        selector: resource.toJSON(),
        key: resource.key,
      },
    },
    error: null,
  };

  return c.json<typeof res>(res);
});
