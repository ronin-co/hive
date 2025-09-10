import { describe, expect, test } from 'bun:test';
import {
  deserializeError,
  KNOWN_ERRORS,
  ResourceNotFoundError,
  StatementExecutionError,
  StatementPreparationError,
  serializeError,
} from '@/errors';
import { Selector } from '@/selector';
import type { Statement } from '@/transaction';

describe('serializeError', () => {
  test('serializeError(Error)', () => {
    const error = new Error('Oh no!');

    const serialized = serializeError(error);

    expect(serialized).toEqual({
      name: 'Error',
      message: 'Oh no!',
      props: {},
    });
  });

  /**
   * Assert that errors such as the `ResourceNotFoundError`, which contain a
   * `resource` property, are properly serialized.
   */
  test('serializeError(ResourceNotFoundError)', () => {
    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    const error = new ResourceNotFoundError(selector);

    const serialized = serializeError(error);

    expect(serialized).toEqual({
      name: ResourceNotFoundError.name,
      message: `${selector.name} was not found.`,
      props: {
        resource: selector.key,
      },
    });
  });

  test('serializeError(StatementPreparationError)', () => {
    const message = 'Error preparing Statement!';

    const statement = {
      sql: 'SELECT * FROM users;',
      params: [],
      method: 'all',
    } satisfies Statement;

    const error = new StatementPreparationError(message, statement);

    const serialized = serializeError(error);

    expect(serialized).toEqual({
      name: StatementPreparationError.name,
      message,
      props: {
        statement,
      },
    });
  });

  test('serializeError(StatementExecutionError)', () => {
    const message = 'Error executing Statement!';

    const statement = {
      sql: 'SELECT * FROM users;',
      params: [],
      method: 'all',
    } satisfies Statement;

    const error = new StatementExecutionError(message, statement);

    const serialized = serializeError(error);

    expect(serialized).toEqual({
      name: StatementExecutionError.name,
      message,
      props: {
        statement,
      },
    });
  });
});

describe('deserializeError', () => {
  test('deserializeError(Error)', () => {
    const error = new Error('Oh no!');

    const serialized = serializeError(error);

    const deserialized = deserializeError(serialized, KNOWN_ERRORS);

    expect(deserialized).toBeInstanceOf(Error);

    expect(deserialized.name).toBe('Error');
    expect(deserialized.message).toBe('Oh no!');
  });

  /**
   * Ensure that `resource` properties are properly deserialized to
   * `Selector` instances.
   */
  test('deserializeError(ResourceNotFoundError)', () => {
    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    const error = new ResourceNotFoundError(selector);

    const serialized = serializeError(error);

    const deserialized = deserializeError<ResourceNotFoundError>(
      serialized,
      KNOWN_ERRORS,
    );

    expect(deserialized).toBeInstanceOf(ResourceNotFoundError);

    expect(deserialized.name).toBe(ResourceNotFoundError.name);
    expect(deserialized.message).toBe(`${selector.name} was not found.`);

    expect(deserialized.resource).toBeInstanceOf(Selector);
    expect(deserialized.resource?.key).toBe(selector.key);
  });

  test('serializeError(StatementPreparationError)', () => {
    const message = 'Error preparing Statement!';

    const statement = {
      sql: 'SELECT * FROM users;',
      params: [],
      method: 'all',
    } satisfies Statement;

    const error = new StatementPreparationError(message, statement);

    const serialized = serializeError(error);

    const deserialized = deserializeError<StatementPreparationError>(
      serialized,
      KNOWN_ERRORS,
    );

    expect(deserialized).toBeInstanceOf(StatementPreparationError);

    expect(deserialized.name).toBe(StatementPreparationError.name);
    expect(deserialized.message).toBe(message);

    expect(deserialized.statement).toEqual(statement);
  });

  test('serializeError(StatementExecutionError)', () => {
    const message = 'Error executing Statement!';

    const statement = {
      sql: 'SELECT * FROM users;',
      params: [],
      method: 'all',
    } satisfies Statement;

    const error = new StatementExecutionError(message, statement);

    const serialized = serializeError(error);

    const deserialized = deserializeError<StatementExecutionError>(
      serialized,
      KNOWN_ERRORS,
    );

    expect(deserialized).toBeInstanceOf(StatementExecutionError);

    expect(deserialized.name).toBe(StatementExecutionError.name);
    expect(deserialized.message).toBe(message);

    expect(deserialized.statement).toEqual(statement);
  });
});
