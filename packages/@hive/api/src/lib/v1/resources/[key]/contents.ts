import { InvalidSelectorError, RequestError } from '@hive/sdk/errors';
import { Selector } from '@hive/sdk/selector';
import { factory } from '@hive/server/factory';
import { auth, resource } from '@hive/server/middleware';
import { endTime, startTime } from 'hono/timing';
import { describeRoute } from 'hono-openapi';
import { resolver } from 'hono-openapi/zod';
import { z } from 'zod';
import type { ApiResponse } from '@/response';

/**
 * Endpoint for retrieving the binary contents of a Resource.
 *
 * @returns `ApiResponse` containing the binary contents of the Resource.
 */
export const GetResourceContents = factory.createHandlers(
  describeRoute({
    description: 'Get the contents of a Resource.',
    tags: ['Resources'],
    responses: {
      200: {
        description: 'Successful',
        content: {
          'application/octet-stream': {
            schema: {
              type: 'string',
              format: 'binary',
            },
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

    // Throw an `InvalidSelectorError` if an invalid Selector was provided.
    if (!['database', 'snapshot', 'branch'].includes(selector.type))
      throw new InvalidSelectorError(selector);

    const contents = await c.env.storage.getContents(
      selector as Selector<'database' | 'snapshot' | 'branch'>,
      { trace },
    );

    endTime(c, 'processing');

    return c.body(contents.stream, {
      status: 200,
      statusText: 'OK',
      headers: {
        'Content-Type': 'application/octet-stream',
        'Content-Disposition': `attachment; filename=${selector.id}.sqlite`,
        'Content-Length': contents.length.toString(),

        // There's currently an issue where a `Response` object omits the
        // `Content-Length` header when it also contains a `Content-Type`
        // header. This workaround ensures that the length of the binary
        // contents can still be correctly read by clients.
        'Binary-Size': contents.length.toString(),
      },
    });
  },
);

export const SetResourceContentsResponseSchema = z.object({
  data: z.object({
    resource: z.object({
      key: z.string(),
    }),
  }),
  error: z.null(),
});

/**
 * Endpoint for replacing the binary contents of a Resource.
 *
 * @returns `ApiResponse` containing the details of the updated Resource.
 */
export const SetResourceContents = factory.createHandlers(
  describeRoute({
    description: 'Set the contents of a Resource.',
    tags: ['Resources'],
    responses: {
      200: {
        description: 'Successful',
        content: {
          'application/json': {
            schema: resolver(SetResourceContentsResponseSchema),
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

    // Throw an `InvalidSelectorError` if an invalid Selector was provided.
    if (!['database', 'snapshot', 'branch'].includes(selector.type))
      throw new InvalidSelectorError(selector);

    const contentType = (c.req.header('content-type') ?? '').toLowerCase();

    let body: { contents: Selector | File };

    if (contentType.includes('application/json')) {
      body = z
        .object({
          contents: z.string().transform((val) => new Selector(val)),
        })
        .parse(await c.req.json());
    } else if (contentType.includes('multipart/form-data')) {
      const form = await c.req.formData();
      const parsed = Object.fromEntries(form.entries());

      body = z
        .object({
          contents: z.union([
            z.instanceof(File),
            z.string().transform((val) => new Selector(val)),
          ]),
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

    const contents =
      body.contents instanceof File
        ? new Uint8Array(await body.contents.arrayBuffer())
        : (new Selector(body.contents) as Selector<'database' | 'snapshot' | 'branch'>);

    // Throw an `InvalidSelectorError` if an invalid Selector was provided.
    if (contents instanceof Selector)
      if (!['database', 'snapshot', 'branch'].includes(contents.type))
        throw new InvalidSelectorError(contents);

    await c.env.storage.setContents(
      selector as Selector<'database' | 'snapshot' | 'branch'>,
      contents,
      { trace },
    );

    endTime(c, 'processing');

    const res: ApiResponse<z.infer<typeof SetResourceContentsResponseSchema>['data']> = {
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
