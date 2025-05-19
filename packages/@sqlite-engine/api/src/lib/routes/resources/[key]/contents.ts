import { type ApiResponse, auth } from '@/index';
import { factory } from '@/lib/factory';
import { resource } from '@/lib/middleware/lib/resource';
import { SerializedSelectorSchema } from '@/lib/selector';
import { RequestError, Selector, type SerializedSelector } from '@sqlite-engine/sdk';
import { endTime, startTime } from 'hono/timing';
import { z } from 'zod';

/**
 * Endpoint for retrieving the binary contents of a Resource.
 *
 * @returns `ApiResponse` containing the binary contents of the Resource.
 */
export const GetResourceContents = factory.createHandlers(
  resource(),

  (c, next) =>
    auth({
      resource: c.get('resource')!,
    })(c, next),

  async (c) => {
    const trace = c.get('trace');
    const selector = c.get('resource')!;

    startTime(c, 'processing');

    const contents = await c.env.storage.getContents(selector, { trace });

    endTime(c, 'processing');

    return c.body(contents, {
      status: 200,
      statusText: 'OK',
      headers: {
        'Content-Type': 'application/octet-stream',
        'Content-Disposition': `attachment; filename=${selector.id}.sqlite`,
      },
    });
  },
);

/**
 * Endpoint for replacing the binary contents of a Resource.
 *
 * @returns `ApiResponse` containing the details of the updated Resource.
 */
export const SetResourceContents = factory.createHandlers(
  resource(),

  (c, next) =>
    auth({
      resource: c.get('resource')!,
    })(c, next),

  async (c) => {
    const trace = c.get('trace');
    const selector = c.get('resource')!;

    startTime(c, 'processing');

    const contentType = (c.req.header('content-type') ?? '').toLowerCase();

    let body: { contents: SerializedSelector | File };

    if (contentType.includes('application/json')) {
      body = z
        .object({
          contents: SerializedSelectorSchema,
        })
        .parse(await c.req.json());
    } else if (contentType.includes('multipart/form-data')) {
      const form = await c.req.formData();
      const parsed = Object.fromEntries(form.entries());

      body = z
        .object({
          contents: z.union([
            z.instanceof(File),
            z
              .string()
              .transform((val) => SerializedSelectorSchema.parse(JSON.parse(val))),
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
        : new Selector(body.contents);

    await c.env.storage.setContents(selector, contents, { trace });

    endTime(c, 'processing');

    const res: ApiResponse<{
      resource: {
        selector: SerializedSelector;
        key: string;
      };
    }> = {
      data: {
        resource: {
          selector: selector.toJSON(),
          key: selector.key,
        },
      },
      error: null,
    };

    return c.json<typeof res>(res);
  },
);
