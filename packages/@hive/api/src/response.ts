import {
  KNOWN_ERRORS,
  RequestError,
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
    // If the Response does not contain JSON data, throw a generic `RequestError`.
    if (!res.headers.get('content-type')?.includes('application/json')) {
      throw new RequestError(
        `An unexpected error occurred. (${res.status} ${res.statusText})`,
        {
          status: res.status,
          statusText: res.statusText,
        },
      );
    }

    const parsed = await z
      .object({
        data: z.null(),
        error: SerializedErrorSchema,
      })
      .parseAsync(await res.json())
      .catch((err) => {
        throw err instanceof ZodError
          ? new RequestError('An unexpected error occurred. (Invalid Error Format)', {
              status: 500,
              statusText: 'Internal Server Error',
            })
          : err;
      });

    const Constructor = KNOWN_ERRORS.get(parsed.error.name);
    const err = Constructor ? new Constructor() : new Error(parsed.error.message);

    // Since not all custom `Error` implementations take their `message` as a
    // parameter, we override the property after initializing it.
    err.message = parsed.error.message;

    throw err;
  }

  // If the response body is not JSON, throw a `RequestError`.
  if (!res.headers.get('content-type')?.includes('application/json')) {
    throw new RequestError('An unexpected error occurred. (Expected JSON)', {
      status: 500,
      statusText: 'Internal Server Error',
    });
  }

  // Parse the response body.
  const parsed = await ApiResponseSchema.parseAsync(await res.json()).catch(() => {
    throw new RequestError('An unexpected error occurred. (Invalid Response Format)', {
      status: 500,
      statusText: 'Internal Server Error',
    });
  });

  // If the response body contains an error, throw it.
  if (parsed.error)
    throw new RequestError('An unexpected error occurred. (Invalid Status Code)', {
      status: 500,
      statusText: 'Internal Server Error',
    });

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
    // If the Response does not contain JSON data, throw a generic `RequestError`.
    if (!res.headers.get('content-type')?.includes('application/json')) {
      throw new RequestError(
        `An unexpected error occurred. (${res.status} ${res.statusText})`,
        {
          status: res.status,
          statusText: res.statusText,
        },
      );
    }

    const parsed = await z
      .object({
        data: z.null(),
        error: SerializedErrorSchema,
      })
      .parseAsync(await res.json())
      .catch((err) => {
        throw err instanceof ZodError
          ? new RequestError('An unexpected error occurred. (Invalid Error Format)', {
              status: 500,
              statusText: 'Internal Server Error',
            })
          : err;
      });

    const Constructor = KNOWN_ERRORS.get(parsed.error.name);
    const err = Constructor ? new Constructor() : new Error(parsed.error.message);

    // Since not all custom `Error` implementations take their `message` as a
    // parameter, we override the property after initializing it.
    err.message = parsed.error.message;

    throw err;
  }

  // If the response body does not contain a `Content-Length` (or `Binary-Size`)
  // header, throw a `RequestError`.
  const length = Number(
    res.headers.get('content-length') ?? res.headers.get('binary-size') ?? Number.NaN,
  );

  if (!length || Number.isNaN(length)) {
    throw new RequestError(
      'An unexpected error occurred. (Invalid `Content-Length` or `Binary-Size`)',
      {
        status: 500,
        statusText: 'Internal Server Error',
      },
    );
  }

  // Convert the response body to a `ByteStream`.
  const stream = new ByteStream(res.body!, { length });

  return stream;
};
