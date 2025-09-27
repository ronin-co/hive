import { BadRequestError, InvalidSelectorError } from '@hive/sdk/errors';
import { Selector } from '@hive/sdk/selector';
import { factory } from '@hive/server/factory';
import { auth, resource } from '@hive/server/middleware';
import { endTime, startTime } from 'hono/timing';
import { z } from 'zod';

/**
 * Endpoint for retrieving the binary contents of a Resource.
 *
 * @returns Response containing the binary contents of the Resource.
 */
export const GetContents = factory.createHandlers(
  resource(),

  (c, next) => auth({ resource: c.get('resource')! })(c, next),

  async (c) => {
    const trace = c.get('trace');
    const selector = c.get('resource')!;

    // Throw an `InvalidSelectorError` if an invalid Selector was provided.
    if (!['database', 'snapshot', 'branch'].includes(selector.type))
      throw new InvalidSelectorError(selector);

    startTime(c, 'storage');

    const { contents, metadata } = await c.env.storage.getContents(
      selector as Selector<'database' | 'snapshot' | 'branch'>,
      { trace },
    );

    endTime(c, 'storage');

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

        'X-Metadata': JSON.stringify(metadata),
      },
    });
  },
);

/**
 * Endpoint for replacing the binary contents of a Resource.
 *
 * @returns Response containing the details of the updated Resource.
 */
export const PutContents = factory.createHandlers(
  resource(),

  (c, next) => auth({ resource: c.get('resource')! })(c, next),

  async (c) => {
    const trace = c.get('trace');
    const selector = c.get('resource')!;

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
      throw new BadRequestError(
        'Content-Type must be one of `application/json` or `multipart/form-data`.',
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

    startTime(c, 'storage');

    await c.env.storage.setContents(
      selector as Selector<'database' | 'snapshot' | 'branch'>,
      contents,
      { trace },
    );

    endTime(c, 'storage');

    return c.json(
      {
        data: {
          resource: {
            key: selector.key,
          },
        },
        error: null,
      },
      200,
    );
  },
);
