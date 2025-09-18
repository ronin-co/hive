import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@hive/bun-driver';
import { MemoryStorage } from '@hive/memory-storage';
import type { CredentialRow } from '@hive/sdk/auth';
import { EventEmitter, type EventMap } from '@hive/sdk/events';
import { Selector } from '@hive/sdk/selector';
import { uuidv7 } from 'uuidv7';
import { ApiKeyAuth } from '@/index';

describe('ApiKeyAuth', () => {
  test('start() (no previous state)', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new MemoryStorage();

    await storage.start({ driver, events });

    const auth = new ApiKeyAuth({
      storage,
    });

    // Test --------------------------------------------------------------------

    // Assert that `start` resolves the created Database.
    const db = await auth.start();

    // Assert that the Database has been correctly initialized.
    expect(
      await db
        .query<[{ name: string; sql: string }]>([
          {
            sql: "SELECT * FROM sqlite_master WHERE type = 'table';",
            params: [],
          },
        ])
        .then(([{ rows }]) => rows.find((row) => row.name === 'api_keys')),
    ).toBeDefined();
  });

  test('start() (previous state)', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new MemoryStorage();

    await storage.start({ driver, events });

    const selector = new Selector({ type: 'database', id: '.auth' });

    await storage.create(selector);

    await storage.query(selector, {
      statements: [
        {
          sql: 'CREATE TABLE IF NOT EXISTS api_keys (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, scope TEXT, token TEXT NOT NULL UNIQUE, expires_at INTEGER, created_at INTEGER NOT NULL, updated_at INTEGER, deleted_at INTEGER);',
          params: [],
          method: 'all',
        },
      ],
      mode: 'DEFERRED',
    });

    const key = await storage
      .query<[CredentialRow]>(selector, {
        statements: [
          {
            sql: 'INSERT INTO api_keys (name, scope, token, expires_at, created_at, updated_at, deleted_at) VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING *;',
            params: [
              'sample-key',
              `db:${crypto.randomUUID()}`,
              uuidv7(),
              null,
              Date.now(),
              null,
              null,
            ],
            method: 'all',
          },
        ],
        mode: 'DEFERRED',
      })
      .then(([{ rows }]) => rows[0]!);

    const auth = new ApiKeyAuth({
      storage,
    });

    // Test --------------------------------------------------------------------

    // Assert that `start` resolves the created Database.
    const db = await auth.start();

    // Assert that the Database has been correctly initialized.
    expect(
      await db
        .query<[{ name: string; sql: string }]>([
          {
            sql: "SELECT * FROM sqlite_master WHERE type = 'table';",
            params: [],
          },
        ])
        .then(([{ rows }]) => rows.find((row) => row.name === 'api_keys')),
    ).toBeDefined();

    // Assert that the existing API Key has not been overridden.
    expect(
      await db
        .query<[CredentialRow]>([
          {
            sql: 'SELECT * FROM api_keys WHERE token = ?',
            params: [key.token],
          },
        ])
        .then(([{ rows }]) => rows),
    ).toEqual([
      {
        id: expect.any(Number),
        name: 'sample-key',
        scope: expect.any(String),
        token: key.token,
        expires_at: null,
        created_at: expect.any(Number),
        updated_at: null,
        deleted_at: null,
      },
    ]);
  });

  test('start() (incomplete previous state)', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new MemoryStorage();

    await storage.start({ driver, events });

    const selector = new Selector({ type: 'database', id: '.auth' });

    await storage.create(selector);

    const auth = new ApiKeyAuth({
      storage,
    });

    // Test --------------------------------------------------------------------

    // Assert that `start` resolves the created Database.
    const db = await auth.start();

    // Assert that the Database has been correctly initialized.
    expect(
      await db
        .query<[{ name: string; sql: string }]>([
          {
            sql: "SELECT * FROM sqlite_master WHERE type = 'table';",
            params: [],
          },
        ])
        .then(([{ rows }]) => rows.find((row) => row.name === 'api_keys')),
    ).toBeDefined();

    // Assert that a temporary API Key has been created.
    expect(
      await db
        .query<[{ count: number }]>([
          {
            sql: 'SELECT COUNT(*) as count FROM api_keys;',
            params: [],
          },
        ])
        .then(([{ rows }]) => rows[0]),
    ).toEqual({
      count: 1,
    });
  });
});
