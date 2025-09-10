import {
  deserializeError,
  KNOWN_ERRORS,
  type SerializedError,
  SerializedErrorSchema,
} from '@hive/sdk/errors';
import { ByteStream } from '@hive/streams';
import { ZodError, z } from 'zod';

export type ApiResponse<T = unknown> =
  | {
      data: T;
      error: null;
    }
  | {
      data: null;
      error: SerializedError;
    };

export const ApiResponseSchema = z.union([
  z.object({
    data: z.unknown(),
    error: z.null(),
  }),
  z.object({
    data: z.null(),
    error: SerializedErrorSchema,
  }),
]);

/**
 * Parses the given `Response`, checks for potential errors and extracts the
 * response data.
 *
 * @param res `Response` object to parse.
 *
 * @returns The parsed response body.
 *
 * @throws If the response body contains an error, it is deserialized
 * and re-thrown.
 */
export const parseApiResponse = async <T>(res: Response): Promise<T> => {
  // Handle errors.
  if (res.status >= 400) {
    // If the Response does not contain JSON data, throw.
    if (!res.headers.get('content-type')?.includes('application/json')) {
      console.warn(
        `Unable to parse API response, contents must be JSON. (${res.status} ${res.statusText})`,
      );
      console.warn(await res.text());

      throw new Error(
        `Unable to parse API response, contents must be JSON. (${res.status} ${res.statusText})`,
      );
    }

    const json = await res.json();

    const parsed = await z
      .object({
        data: z.null(),
        error: SerializedErrorSchema,
      })
      .parseAsync(json)
      .catch(async (err) => {
        console.warn(
          `Unable to parse API response, contents must follow \`SerializedErrorSchema\`. (${res.status} ${res.statusText})`,
        );
        console.warn(json);

        throw err instanceof ZodError
          ? new Error(
              `Unable to parse API response, contents must follow \`SerializedErrorSchema\`. (${res.status} ${res.statusText})`,
            )
          : err;
      });

    throw deserializeError(parsed.error, KNOWN_ERRORS);
  }

  // If the response body is not JSON, throw a `RequestError`.
  if (!res.headers.get('content-type')?.includes('application/json')) {
    console.warn(
      `Unable to parse API response, contents must be JSON. (${res.status} ${res.statusText})`,
    );
    console.warn(await res.text());

    throw new Error(
      `Unable to parse API response, contents must be JSON. (${res.status} ${res.statusText})`,
    );
  }

  const json = await res.json();

  // Parse the response body.
  const parsed = await ApiResponseSchema.parseAsync(json).catch(async (err) => {
    console.warn(
      `Unable to parse API response, contents must follow \`ApiResponseSchema\`. (${res.status} ${res.statusText})`,
    );
    console.warn(json);

    throw err instanceof ZodError
      ? new Error(
          `Unable to parse API response, contents must follow \`ApiResponseSchema\`. (${res.status} ${res.statusText})`,
        )
      : err;
  });

  // If the response body contains an error, throw it.
  if (parsed.error) {
    console.warn(
      `API returned an invalid response. Response with status code ${res.status} (${res.statusText}) should not contain an error.`,
    );
    console.warn(json);

    throw new Error(
      `API returned an invalid response. Response with status code ${res.status} (${res.statusText}) should not contain an error.`,
    );
  }

  return parsed.data as T;
};

/**
 * Parses the given `Response`, checks for potential errors and extracts the
 * response data as a `ByteStream`.
 *
 * @param res `Response` object to parse.
 *
 * @returns The parsed response body as a `ByteStream`.
 *
 * @throws If the response body contains an error, it is deserialized
 * and re-thrown.
 */
export const parseApiBinaryResponse = async (res: Response): Promise<ByteStream> => {
  // Handle errors.
  if (res.status >= 400) {
    // If the Response does not contain JSON data, throw.
    if (!res.headers.get('content-type')?.includes('application/json')) {
      console.warn(
        `Unable to parse API response, contents must be JSON. (${res.status} ${res.statusText})`,
      );
      console.warn(await res.text());

      throw new Error(
        `Unable to parse API response, contents must be JSON. (${res.status} ${res.statusText})`,
      );
    }

    const json = await res.json();

    const parsed = await z
      .object({
        data: z.null(),
        error: SerializedErrorSchema,
      })
      .parseAsync(json)
      .catch((err) => {
        console.warn(
          `Unable to parse API response, contents must follow \`SerializedErrorSchema\`. (${res.status} ${res.statusText})`,
        );
        console.warn(json);

        throw err instanceof ZodError
          ? new Error(
              `Unable to parse API response, contents must follow \`SerializedErrorSchema\`. (${res.status} ${res.statusText})`,
            )
          : err;
      });

    throw deserializeError(parsed.error, KNOWN_ERRORS);
  }

  // If the response body does not contain a `Content-Length` (or `Binary-Size`)
  // header, throw.
  const length = Number(
    res.headers.get('content-length') ?? res.headers.get('binary-size') ?? Number.NaN,
  );

  if (!length || Number.isNaN(length)) {
    console.warn(
      `Unable to parse API response, contents must contain a \`Content-Length\` or \`Binary-Size\` header. (${res.status} ${res.statusText})`,
    );
    console.warn(res.headers);

    throw new Error(
      `Unable to parse API response, contents must contain a \`Content-Length\` or \`Binary-Size\` header. (${res.status} ${res.statusText})`,
    );
  }

  // Convert the response body to a `ByteStream`.
  const stream = new ByteStream(res.body!, { length });

  return stream;
};
