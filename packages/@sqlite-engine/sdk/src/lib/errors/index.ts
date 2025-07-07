import { z } from 'zod';
import {
  ExpiredCredentialsError,
  InvalidCredentialsError,
  MissingCredentialsError,
} from '@/lib/errors/lib/auth';
import { FeatureNotImplementedError } from '@/lib/errors/lib/feature';
import { NetworkError, RequestError } from '@/lib/errors/lib/network';
import {
  StatementExecutionError,
  StatementPreparationError,
} from '@/lib/errors/lib/query';
import {
  ResourceExistsError,
  ResourceNotAccessibleError,
  ResourceNotFoundError,
} from '@/lib/errors/lib/resource';
import { InvalidSelectorError, InvalidSelectorKeyError } from '@/lib/errors/lib/selector';
import { InvalidBinaryContentsError } from '@/lib/errors/lib/sqlite';

export * from '@/lib/errors/lib/auth';
export * from '@/lib/errors/lib/feature';
export * from '@/lib/errors/lib/network';
export * from '@/lib/errors/lib/query';
export * from '@/lib/errors/lib/resource';
export * from '@/lib/errors/lib/selector';
export * from '@/lib/errors/lib/sqlite';

export const SerializedErrorSchema = z.object({
  name: z.string(),
  message: z.string(),
  properties: z.any(),
});

export type SerializedError = z.infer<typeof SerializedErrorSchema>;

// biome-ignore lint/suspicious/noExplicitAny: Required for deserialization.
export const ENGINE_ERRORS = new Map<string, new (...args: Array<any>) => Error>([
  // @/lib/errors/lib/auth
  [MissingCredentialsError.name, MissingCredentialsError],
  [InvalidCredentialsError.name, InvalidCredentialsError],
  [ExpiredCredentialsError.name, ExpiredCredentialsError],

  // @/lib/errors/lib/feature
  [FeatureNotImplementedError.name, FeatureNotImplementedError],

  // @/lib/errors/lib/network
  [NetworkError.name, NetworkError],
  [RequestError.name, RequestError],

  // @/lib/errors/lib/query
  [StatementPreparationError.name, StatementPreparationError],
  [StatementExecutionError.name, StatementExecutionError],

  // @/lib/errors/lib/resource
  [ResourceNotFoundError.name, ResourceNotFoundError],
  [ResourceExistsError.name, ResourceExistsError],
  [ResourceNotAccessibleError.name, ResourceNotAccessibleError],

  // @/lib/errors/lib/selector
  [InvalidSelectorError.name, InvalidSelectorError],
  [InvalidSelectorKeyError.name, InvalidSelectorKeyError],

  // @/lib/errors/lib/sqlite
  [InvalidBinaryContentsError.name, InvalidBinaryContentsError],
]);

/**
 * Utility for serializing an `Error`-like object into a JSON object,
 * allowing for it to be transferred across process boundaries.
 *
 * For security reasons, the `stack` property is not included in the
 * serialized error object.
 *
 * @param error `Error`-like object to serialize.
 *
 * @returns JSON-compatible `SerializedError` object.
 */
export const serializeError = (error: Error): SerializedError => ({
  name: error.name,
  message: error.message,
  properties: Object.fromEntries(
    Object.entries(error).filter(
      ([key]) =>
        key !== 'name' &&
        key !== 'message' &&
        key !== 'stack' &&
        key !== 'originalColumn' &&
        key !== 'originalLine',
    ),
  ),
});

/**
 * Utility for deserializing a `SerializedError` object into an actual
 * error instance.
 *
 * @param serialized `SerializedError` object to deserialize.
 * @param constructors Map of error constructors.
 *
 * @returns Deserialized error instance.
 */
export const deserializeError = <T extends Error>(
  serialized: SerializedError,
  constructors: Map<string, new (...args: Array<unknown>) => T>,
): T => {
  const Constructor = constructors.get(serialized.name) ?? Error;

  // Create a new Instance of the Error constructor.
  const error = new Constructor();

  // Since not all custom errors take their `message` as a parameter, we
  // override the property after initializing it.
  error.message = serialized.message;

  // Set the properties of the error.
  Object.assign(error, serialized.properties);

  return error as T;
};
