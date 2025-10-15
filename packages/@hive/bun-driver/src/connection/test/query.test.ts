import { describe, expect, test } from 'bun:test';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { SQLITE_FIXTURE } from '@hive/sdk/sqlite';
import { BunDriver } from '@/index';

describe('BunDatabaseConnection(contents: Uint8Array)', () => {
  test("query([{ ..., method: 'values' }])", async () => {
    const driver = new BunDriver();

    try {
      // Setup -----------------------------------------------------------------

      await driver.start();

      const db = await driver.open(SQLITE_FIXTURE);

      // Test ------------------------------------------------------------------

      // Assert that table creations return the expected results.
      expect(
        await db.query({
          statements: [
            {
              sql: 'CREATE TABLE samples (sample TEXT);',
              params: null,
              method: 'values',
            },
          ],
          mode: 'DEFERRED',
        }),
      ).toEqual([
        {
          statement: {
            sql: 'CREATE TABLE samples (sample TEXT);',
            params: null,
            method: 'values',
          },
          rows: [],
        },
      ]);

      // Assert that inserts return the expected results.
      expect(
        await db.query({
          statements: [
            {
              sql: 'INSERT INTO samples (sample) VALUES (?) RETURNING *;',
              params: ['test'],
              method: 'values',
            },
          ],
          mode: 'DEFERRED',
        }),
      ).toEqual([
        {
          statement: {
            sql: 'INSERT INTO samples (sample) VALUES (?) RETURNING *;',
            params: ['test'],
            method: 'values',
          },
          rows: [['test']],
        },
      ]);
    } finally {
      await driver.stop();
    }
  });

  test("query([{ ..., method: 'all' }])", async () => {
    const driver = new BunDriver();

    try {
      // Setup -----------------------------------------------------------------

      await driver.start();

      const db = await driver.open(SQLITE_FIXTURE);

      // Test ------------------------------------------------------------------

      // Assert that table creations return the expected results.
      expect(
        await db.query({
          statements: [
            {
              sql: 'CREATE TABLE samples (sample TEXT);',
              params: null,
              method: 'all',
            },
          ],
          mode: 'DEFERRED',
        }),
      ).toEqual([
        {
          statement: {
            sql: 'CREATE TABLE samples (sample TEXT);',
            params: null,
            method: 'all',
          },
          rows: [],
        },
      ]);

      // Assert that inserts return the expected results.
      expect(
        await db.query({
          statements: [
            {
              sql: 'INSERT INTO samples (sample) VALUES (?) RETURNING *;',
              params: ['test'],
              method: 'all',
            },
          ],
          mode: 'DEFERRED',
        }),
      ).toEqual([
        {
          statement: {
            sql: 'INSERT INTO samples (sample) VALUES (?) RETURNING *;',
            params: ['test'],
            method: 'all',
          },
          rows: [{ sample: 'test' }],
        },
      ]);
    } finally {
      await driver.stop();
    }
  });

  test("query([{ ..., method: 'get' }])", async () => {
    const driver = new BunDriver();

    try {
      // Setup -----------------------------------------------------------------

      await driver.start();

      const db = await driver.open(SQLITE_FIXTURE);

      // Test ------------------------------------------------------------------

      // Assert that table creations return the expected results.
      expect(
        await db.query({
          statements: [
            {
              sql: 'CREATE TABLE samples (sample TEXT);',
              params: null,
              method: 'get',
            },
          ],
          mode: 'DEFERRED',
        }),
      ).toEqual([
        {
          statement: {
            sql: 'CREATE TABLE samples (sample TEXT);',
            params: null,
            method: 'get',
          },
          // @ts-expect-error - TODO (@juriadams): Find a way to properly type this.
          rows: [null],
        },
      ]);

      // Assert that inserts return the expected results.
      expect(
        await db.query({
          statements: [
            {
              sql: 'INSERT INTO samples (sample) VALUES (?) RETURNING *;',
              params: ['test'],
              method: 'get',
            },
          ],
          mode: 'DEFERRED',
        }),
      ).toEqual([
        {
          statement: {
            sql: 'INSERT INTO samples (sample) VALUES (?) RETURNING *;',
            params: ['test'],
            method: 'get',
          },
          rows: [{ sample: 'test' }],
        },
      ]);
    } finally {
      await driver.stop();
    }
  });

  test("query([{ ..., method: 'run' }])", async () => {
    const driver = new BunDriver();

    try {
      // Setup -----------------------------------------------------------------

      await driver.start();

      const db = await driver.open(SQLITE_FIXTURE);

      // Test ------------------------------------------------------------------

      // Assert that table creations return the expected results.
      expect(
        await db.query({
          statements: [
            {
              sql: 'CREATE TABLE samples (sample TEXT);',
              params: null,
              method: 'run',
            },
          ],
          mode: 'DEFERRED',
        }),
      ).toEqual([
        {
          statement: {
            sql: 'CREATE TABLE samples (sample TEXT);',
            params: null,
            method: 'run',
          },
          rows: [],
        },
      ]);

      // Assert that inserts return the expected results.
      expect(
        await db.query({
          statements: [
            {
              sql: 'INSERT INTO samples (sample) VALUES (?) RETURNING *;',
              params: ['test'],
              method: 'run',
            },
          ],
          mode: 'DEFERRED',
        }),
      ).toEqual([
        {
          statement: {
            sql: 'INSERT INTO samples (sample) VALUES (?) RETURNING *;',
            params: ['test'],
            method: 'run',
          },
          rows: [],
        },
      ]);
    } finally {
      await driver.stop();
    }
  });
});

describe('BunDatabaseConnection(contents: string)', () => {
  test("query([{ ..., method: 'values' }])", async () => {
    const driver = new BunDriver();

    const dir = resolve('.test', crypto.randomUUID());
    const path = resolve(dir, 'db.sqlite');

    await mkdir(dir, { recursive: true });

    await writeFile(path, SQLITE_FIXTURE);

    try {
      // Setup -----------------------------------------------------------------

      await driver.start();

      const db = await driver.open(path);

      // Test ------------------------------------------------------------------

      // Assert that table creations return the expected results.
      expect(
        await db.query({
          statements: [
            {
              sql: 'CREATE TABLE samples (sample TEXT);',
              params: null,
              method: 'values',
            },
          ],
          mode: 'DEFERRED',
        }),
      ).toEqual([
        {
          statement: {
            sql: 'CREATE TABLE samples (sample TEXT);',
            params: null,
            method: 'values',
          },
          rows: [],
        },
      ]);

      // Assert that inserts return the expected results.
      expect(
        await db.query({
          statements: [
            {
              sql: 'INSERT INTO samples (sample) VALUES (?) RETURNING *;',
              params: ['test'],
              method: 'values',
            },
          ],
          mode: 'DEFERRED',
        }),
      ).toEqual([
        {
          statement: {
            sql: 'INSERT INTO samples (sample) VALUES (?) RETURNING *;',
            params: ['test'],
            method: 'values',
          },
          rows: [['test']],
        },
      ]);
    } finally {
      await driver.stop();

      await rm(dir, { recursive: true });
    }
  });

  test("query([{ ..., method: 'all' }])", async () => {
    const driver = new BunDriver();

    const dir = resolve('.test', crypto.randomUUID());
    const path = resolve(dir, 'db.sqlite');

    await mkdir(dir, { recursive: true });

    await writeFile(path, SQLITE_FIXTURE);

    try {
      // Setup -----------------------------------------------------------------

      await driver.start();

      const db = await driver.open(path);

      // Test ------------------------------------------------------------------

      // Assert that table creations return the expected results.
      expect(
        await db.query({
          statements: [
            {
              sql: 'CREATE TABLE samples (sample TEXT);',
              params: null,
              method: 'all',
            },
          ],
          mode: 'DEFERRED',
        }),
      ).toEqual([
        {
          statement: {
            sql: 'CREATE TABLE samples (sample TEXT);',
            params: null,
            method: 'all',
          },
          rows: [],
        },
      ]);

      // Assert that inserts return the expected results.
      expect(
        await db.query({
          statements: [
            {
              sql: 'INSERT INTO samples (sample) VALUES (?) RETURNING *;',
              params: ['test'],
              method: 'all',
            },
          ],
          mode: 'DEFERRED',
        }),
      ).toEqual([
        {
          statement: {
            sql: 'INSERT INTO samples (sample) VALUES (?) RETURNING *;',
            params: ['test'],
            method: 'all',
          },
          rows: [{ sample: 'test' }],
        },
      ]);
    } finally {
      await driver.stop();

      await rm(dir, { recursive: true });
    }
  });

  test("query([{ ..., method: 'get' }])", async () => {
    const driver = new BunDriver();

    const dir = resolve('.test', crypto.randomUUID());
    const path = resolve(dir, 'db.sqlite');

    await mkdir(dir, { recursive: true });

    await writeFile(path, SQLITE_FIXTURE);

    try {
      // Setup -----------------------------------------------------------------

      await driver.start();

      const db = await driver.open(path);

      // Test ------------------------------------------------------------------

      // Assert that table creations return the expected results.
      expect(
        await db.query({
          statements: [
            {
              sql: 'CREATE TABLE samples (sample TEXT);',
              params: null,
              method: 'get',
            },
          ],
          mode: 'DEFERRED',
        }),
      ).toEqual([
        {
          statement: {
            sql: 'CREATE TABLE samples (sample TEXT);',
            params: null,
            method: 'get',
          },
          // @ts-expect-error - TODO (@juriadams): Find a way to properly type this.
          rows: [null],
        },
      ]);

      // Assert that inserts return the expected results.
      expect(
        await db.query({
          statements: [
            {
              sql: 'INSERT INTO samples (sample) VALUES (?) RETURNING *;',
              params: ['test'],
              method: 'get',
            },
          ],
          mode: 'DEFERRED',
        }),
      ).toEqual([
        {
          statement: {
            sql: 'INSERT INTO samples (sample) VALUES (?) RETURNING *;',
            params: ['test'],
            method: 'get',
          },
          rows: [{ sample: 'test' }],
        },
      ]);
    } finally {
      await driver.stop();

      await rm(dir, { recursive: true });
    }
  });

  test("query([{ ..., method: 'run' }])", async () => {
    const driver = new BunDriver();

    const dir = resolve('.test', crypto.randomUUID());
    const path = resolve(dir, 'db.sqlite');

    await mkdir(dir, { recursive: true });

    await writeFile(path, SQLITE_FIXTURE);

    try {
      // Setup -----------------------------------------------------------------

      await driver.start();

      const db = await driver.open(path);

      // Test ------------------------------------------------------------------

      // Assert that table creations return the expected results.
      expect(
        await db.query({
          statements: [
            {
              sql: 'CREATE TABLE samples (sample TEXT);',
              params: null,
              method: 'run',
            },
          ],
          mode: 'DEFERRED',
        }),
      ).toEqual([
        {
          statement: {
            sql: 'CREATE TABLE samples (sample TEXT);',
            params: null,
            method: 'run',
          },
          rows: [],
        },
      ]);

      // Assert that inserts return the expected results.
      expect(
        await db.query({
          statements: [
            {
              sql: 'INSERT INTO samples (sample) VALUES (?) RETURNING *;',
              params: ['test'],
              method: 'run',
            },
          ],
          mode: 'DEFERRED',
        }),
      ).toEqual([
        {
          statement: {
            sql: 'INSERT INTO samples (sample) VALUES (?) RETURNING *;',
            params: ['test'],
            method: 'run',
          },
          rows: [],
        },
      ]);
    } finally {
      await driver.stop();

      await rm(dir, { recursive: true });
    }
  });
});
