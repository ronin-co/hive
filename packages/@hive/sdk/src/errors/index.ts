import { z } from 'zod';
import {
  ExpiredCredentialsError,
  InvalidCredentialsError,
  MissingCredentialsError,
} from '@/errors/lib/auth';
import { FeatureNotImplementedError } from '@/errors/lib/feature';
import { NetworkError } from '@/errors/lib/network';
import { BadRequestError } from '@/errors/lib/request';
import {
  ResourceExistsError,
  ResourceNotAccessibleError,
  ResourceNotFoundError,
} from '@/errors/lib/resource';
import { InvalidSelectorError, InvalidSelectorKeyError } from '@/errors/lib/selector';
import { InvalidBinaryContentsError } from '@/errors/lib/sqlite';
import {
  StatementExecutionError,
  StatementPreparationError,
} from '@/errors/lib/transaction';
import { Selector } from '@/selector';

export * from '@/errors/lib/auth';
export * from '@/errors/lib/feature';
export * from '@/errors/lib/network';
export * from '@/errors/lib/request';
export * from '@/errors/lib/resource';
export * from '@/errors/lib/selector';
export * from '@/errors/lib/sqlite';
export * from '@/errors/lib/transaction';

export const SerializedErrorSchema = z.object({
  name: z.string(),
  message: z.string(),
  props: z.record(z.string(), z.any()).optional(),
});

export type SerializedError = z.infer<typeof SerializedErrorSchema>;

// biome-ignore lint/suspicious/noExplicitAny: Required for deserialization.
export const KNOWN_ERRORS = new Map<string, new (...args: Array<any>) => Error>([
  // @/errors/lib/auth
  [MissingCredentialsError.name, MissingCredentialsError],
  [InvalidCredentialsError.name, InvalidCredentialsError],
  [ExpiredCredentialsError.name, ExpiredCredentialsError],

  // @/errors/lib/feature
  [FeatureNotImplementedError.name, FeatureNotImplementedError],

  // @/errors/lib/network
  [NetworkError.name, NetworkError],

  // @/errors/lib/request
  [BadRequestError.name, BadRequestError],

  // @/errors/lib/transaction
  [StatementPreparationError.name, StatementPreparationError],
  [StatementExecutionError.name, StatementExecutionError],

  // @/errors/lib/resource
  [ResourceNotFoundError.name, ResourceNotFoundError],
  [ResourceExistsError.name, ResourceExistsError],
  [ResourceNotAccessibleError.name, ResourceNotAccessibleError],

  // @/errors/lib/selector
  [InvalidSelectorError.name, InvalidSelectorError],
  [InvalidSelectorKeyError.name, InvalidSelectorKeyError],

  // @/errors/lib/sqlite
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
export const serializeError = (error: Error): SerializedError => {
  const props = Object.fromEntries(
    Object.entries(error).filter(
      ([key]) =>
        key !== 'name' &&
        key !== 'message' &&
        key !== 'stack' &&
        key !== 'originalColumn' &&
        key !== 'originalLine',
    ),
  );

  // If the error contains a `Selector` instance as the `resource` property,
  // serialize it as well.
  if ('resource' in error && error.resource instanceof Selector)
    props.resource = error.resource.key;

  return {
    name: error.name,
    message: error.message,
    props,
  };
};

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

  // If the error props contain a `resource` property, deserialize it to a
  // `Selector` instance.
  if (serialized.props && 'resource' in serialized.props) {
    try {
      serialized.props.resource = new Selector(serialized.props.resource);
    } catch (_err) {
      serialized.props.resource = null;
    }
  }

  // Set the properties of the error.
  Object.assign(error, serialized.props);

  return error as T;
};
