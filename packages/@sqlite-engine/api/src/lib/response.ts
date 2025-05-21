import {
  ENGINE_ERRORS,
  RequestError,
  type SerializedError,
  SerializedErrorSchema,
} from '@sqlite-engine/sdk';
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
 * Parses the given `Response`, depending on the desired format. If the Response
 * contains an Error, be that a known or unknown error, it is deserialized
 * and thrown.
 *
 * @param res `Response` object to parse.
 * @param as Whether to return the results as a parsed JSON object or as
 * raw binary data.
 *
 * @returns The parsed response body in the desired format.
 *
 * @throws If the response body contains an error, it is deserialized
 * and re-thrown.
 */
export const convertResponse = async <T>(
  res: Response,
  options?: {
    /**
     * Whether to return the converted response as raw binary data.
     */
    binary?: boolean;
  },
): Promise<T> => {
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

    const Constructor = ENGINE_ERRORS.get(parsed.error.name);
    const err = Constructor ? new Constructor() : new Error(parsed.error.message);

    // Since not all custom `Error` implementations take their `message` as a
    // parameter, we override the property after initializing it.
    err.message = parsed.error.message;

    throw err;
  }

  // If binary data is expected, return the raw body.
  if (options?.binary) return new Uint8Array(await res.arrayBuffer()) as T;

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
