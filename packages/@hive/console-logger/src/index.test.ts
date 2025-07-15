import { describe, expect, test } from 'bun:test';
import { LogLevel, type LogPayload } from '@hive/sdk';
import { ConsoleLogger } from '@/index';

const PAYLOAD = {
  labels: {
    'example-label': 'example-value',
  },
  metadata: {
    'example-metadata': 'example-value',
  },
} satisfies LogPayload;

describe('ConsoleLogger', () => {
  test('debug() ({ min: null })', () => {
    // Setup -------------------------------------------------------------------

    const logger = new ConsoleLogger({ min: null });

    const debug = console.debug;
    const invocations = new Array<Parameters<typeof console.debug>>();

    console.debug = (...args) => invocations.push(args);

    try {
      // Test ------------------------------------------------------------------

      logger.debug('test', PAYLOAD);

      expect(invocations).toEqual([]);
    } finally {
      // Cleanup ---------------------------------------------------------------

      console.debug = debug;
    }
  });

  test('debug() ({ min: LogLevel.DEBUG, prefix: null })', () => {
    // Setup -------------------------------------------------------------------

    const logger = new ConsoleLogger({ min: LogLevel.DEBUG, prefix: null });

    const debug = console.debug;
    const invocations = new Array<Parameters<typeof console.debug>>();

    console.debug = (...args) => invocations.push(args);

    try {
      // Test ------------------------------------------------------------------

      logger.debug('test', PAYLOAD);

      expect(invocations).toEqual([
        [
          `[${new Date().toISOString()}] test`,
          {
            'example-metadata': 'example-value',
          },
        ],
      ]);
    } finally {
      // Cleanup ---------------------------------------------------------------

      console.debug = debug;
    }
  });

  test("debug() ({ min: LogLevel.DEBUG, prefix: 'sample-prefix' })", () => {
    // Setup -------------------------------------------------------------------

    const logger = new ConsoleLogger({ min: LogLevel.DEBUG, prefix: 'sample-prefix' });

    const debug = console.debug;
    const invocations = new Array<Parameters<typeof console.debug>>();

    console.debug = (...args) => invocations.push(args);

    try {
      // Test ------------------------------------------------------------------

      logger.debug('test', PAYLOAD);

      expect(invocations).toEqual([
        [
          `[${new Date().toISOString()}] [sample-prefix] test`,
          {
            'example-metadata': 'example-value',
          },
        ],
      ]);
    } finally {
      // Cleanup ---------------------------------------------------------------

      console.debug = debug;
    }
  });

  test('info() ({ prefix: null })', () => {
    // Setup -------------------------------------------------------------------

    const logger = new ConsoleLogger({ prefix: null });

    const info = console.info;
    const invocations = new Array<Parameters<typeof console.info>>();

    console.info = (...args) => invocations.push(args);

    try {
      // Test ------------------------------------------------------------------

      logger.info('test', PAYLOAD);

      expect(invocations).toEqual([
        [
          `[${new Date().toISOString()}] test`,
          {
            'example-metadata': 'example-value',
          },
        ],
      ]);
    } finally {
      // Cleanup ---------------------------------------------------------------

      console.info = info;
    }
  });

  test("info() ({ prefix: 'sample-prefix' })", () => {
    // Setup -------------------------------------------------------------------

    const logger = new ConsoleLogger({ prefix: 'sample-prefix' });

    const info = console.info;
    const invocations = new Array<Parameters<typeof console.info>>();

    console.info = (...args) => invocations.push(args);

    try {
      // Test ------------------------------------------------------------------

      logger.info('test', PAYLOAD);

      expect(invocations).toEqual([
        [
          `[${new Date().toISOString()}] [sample-prefix] test`,
          {
            'example-metadata': 'example-value',
          },
        ],
      ]);
    } finally {
      // Cleanup ---------------------------------------------------------------

      console.info = info;
    }
  });

  test('warn() ({ prefix: null })', () => {
    // Setup -------------------------------------------------------------------

    const logger = new ConsoleLogger({ prefix: null });

    const warn = console.warn;
    const invocations = new Array<Parameters<typeof console.warn>>();

    console.warn = (...args) => invocations.push(args);

    try {
      // Test ------------------------------------------------------------------

      logger.warn('test', PAYLOAD);

      expect(invocations).toEqual([
        [
          `[${new Date().toISOString()}] test`,
          {
            'example-metadata': 'example-value',
          },
        ],
      ]);
    } finally {
      // Cleanup ---------------------------------------------------------------

      console.warn = warn;
    }
  });

  test("warn() ({ prefix: 'sample-prefix' })", () => {
    // Setup -------------------------------------------------------------------

    const logger = new ConsoleLogger({ prefix: 'sample-prefix' });

    const warn = console.warn;
    const invocations = new Array<Parameters<typeof console.warn>>();

    console.warn = (...args) => invocations.push(args);

    try {
      // Test ------------------------------------------------------------------

      logger.warn('test', PAYLOAD);

      expect(invocations).toEqual([
        [
          `[${new Date().toISOString()}] [sample-prefix] test`,
          {
            'example-metadata': 'example-value',
          },
        ],
      ]);
    } finally {
      // Cleanup ---------------------------------------------------------------

      console.warn = warn;
    }
  });

  test('error() ({ prefix: null })', () => {
    // Setup -------------------------------------------------------------------

    const logger = new ConsoleLogger({ prefix: null });

    const error = console.error;
    const invocations = new Array<Parameters<typeof console.error>>();

    console.error = (...args) => invocations.push(args);

    try {
      // Test ------------------------------------------------------------------

      logger.error('test', PAYLOAD);

      expect(invocations).toEqual([
        [
          `[${new Date().toISOString()}] test`,
          {
            'example-metadata': 'example-value',
          },
        ],
      ]);
    } finally {
      // Cleanup ---------------------------------------------------------------

      console.error = error;
    }
  });

  test("error() ({ prefix: 'sample-prefix' })", () => {
    // Setup -------------------------------------------------------------------

    const logger = new ConsoleLogger({ prefix: 'sample-prefix' });

    const error = console.error;
    const invocations = new Array<Parameters<typeof console.error>>();

    console.error = (...args) => invocations.push(args);

    try {
      // Test ------------------------------------------------------------------

      logger.error('test', PAYLOAD);

      expect(invocations).toEqual([
        [
          `[${new Date().toISOString()}] [sample-prefix] test`,
          {
            'example-metadata': 'example-value',
          },
        ],
      ]);
    } finally {
      // Cleanup ---------------------------------------------------------------

      console.error = error;
    }
  });
});
