import {
  Auth,
  type CreateCredentialOptions,
  type Credential,
  type CredentialRow,
  type UpdateCredentialOptions,
} from '@hive/sdk/auth';
import type { Database } from '@hive/sdk/database';
import {
  ExpiredCredentialsError,
  InvalidCredentialsError,
  MissingCredentialsError,
  ResourceNotFoundError,
} from '@hive/sdk/errors';
import type { Logger } from '@hive/sdk/logger';
import { Selector } from '@hive/sdk/selector';
import type { Storage } from '@hive/sdk/storage';
import type { StatementParamValue } from '@hive/sdk/transaction';
import { uuidv7 } from 'uuidv7';

export interface ApiKeyAuthConfig {
  /**
   * Logger instance to use for logging.
   */
  logger?: Logger | null | undefined;

  /**
   * Storage instance to use for storing and retrieving the Database containing
   * the API keys.
   */
  storage: Storage;

  /**
   * Array of static API keys that work without access to the `.auth` Database.
   */
  staticKeys?: Array<string> | null | undefined;
}

export class ApiKeyAuth extends Auth {
  public static selector = new Selector({ type: 'database', id: '.auth' });

  /**
   * Storage instance to use for storing and retrieving the Database containing
   * the API keys.
   */
  public readonly storage: Storage;

  /**
   * Logger instance to use for logging.
   */
  public readonly logger: Logger | null;

  /**
   * Array of static API keys that work without access to the `.auth` Database.
   */
  public readonly staticKeys: Array<string>;

  /**
   * Reference to the Database the API keys are stored in.
   */
  public database: Database | null = null;

  /**
   * Reference to the Promise returned when invoking `start`.
   * Used primarily to deduplicate Database initialization.
   */
  private starting: Promise<Database> | null = null;

  constructor(config: ApiKeyAuthConfig) {
    super();

    this.storage = config.storage;
    this.logger = config.logger ?? null;
    this.staticKeys = config.staticKeys ?? [];
  }

  /**
   * Get the Database containing the API keys.
   *
   * Ensures that the Database is initialized in the Storage instance, even
   * across free/restart cycles.
   *
   * @returns Promise resolving the Database containing the API keys.
   */
  private readonly getAuthDatabase = async (): Promise<Database> => {
    if (this.database) {
      try {
        // Validate the cached Database still exists in storage.
        await this.storage.get(this.database);

        return this.database;
      } catch (err) {
        if (err instanceof ResourceNotFoundError) {
          // Database was freed, re-initializing.
          this.database = null;

          return this.start();
        }

        throw err;
      }
    }

    return this.start();
  };

  /**
   * Start the API Key Authentication instance.
   *
   * @returns Promise resolving the Database containing the API keys.
   */
  public readonly start = async (): Promise<Database> => {
    if (this.database) return this.database;
    if (this.starting) return this.starting;

    // biome-ignore lint/suspicious/noAsyncPromiseExecutor: Desired behavior.
    this.starting = new Promise(async (resolve, reject) => {
      const selector = ApiKeyAuth.selector;

      try {
        const { resource: db } = await this.storage.get(selector).catch((err) => {
          if (err instanceof ResourceNotFoundError) return this.storage.create(selector);

          throw err;
        });

        // Provision the Database.
        await db.query([
          `CREATE TABLE IF NOT EXISTS api_keys (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            scope TEXT,
            token TEXT NOT NULL UNIQUE,
            expires_at INTEGER,
            created_at INTEGER NOT NULL,
            updated_at INTEGER,
            deleted_at INTEGER
          );`,
          'CREATE INDEX IF NOT EXISTS idx_api_keys_token ON api_keys (token);',
        ]);

        // Store the Database.
        this.database = db;

        const totalKeys = await db
          .query<[{ count: number }]>(['SELECT COUNT(*) as count FROM api_keys;'])
          .then(([{ rows }]) => rows[0]!.count);

        // If no API Keys exist yet, create a temporary API Key that can be
        // used to configure the instance and print it to the console.
        if (totalKeys === 0) {
          const key = await this.create({
            name: 'default',
            scope: null,
            expiresAt: new Date(Date.now() + 5 * 60 * 1000),
          });

          console.info(
            `\n\n\nNo API Keys found the configured Database. Use the following Token to configure your instance (expires in 5 minutes): ${key.token}\n\n\n`,
          );
        }

        return resolve(db);
      } catch (err) {
        reject(err);
      } finally {
        this.starting = null;
      }
    });

    return this.starting;
  };

  /**
   * Stop the API Key Authentication instance.
   *
   * @returns Promise resolving once the API Key Authentication instance has
   * been stopped.
   */
  public readonly stop = async (): Promise<void> => {
    // If the instance is running, free the Database.
    if (this.database) await this.database.free();
    this.database = null;
  };

  public readonly list = async (): Promise<Array<Credential>> => {
    const db = await this.getAuthDatabase();

    const keys = await db
      .query<[CredentialRow]>(['SELECT * FROM api_keys;'])
      .then(([{ rows }]) =>
        rows.map(
          (row) =>
            ({
              id: row.id.toString(),
              name: row.name,
              scope: row.scope,
              token: '*'.repeat(32),
              expiresAt: row.expires_at ? new Date(row.expires_at) : null,
              createdAt: new Date(row.created_at),
              updatedAt: row.updated_at ? new Date(row.updated_at) : null,
              deletedAt: row.deleted_at ? new Date(row.deleted_at) : null,
            }) satisfies Credential,
        ),
      );

    return keys;
  };

  public readonly create = async (opts: CreateCredentialOptions): Promise<Credential> => {
    const { name, scope, expiresAt } = opts;

    const db = await this.getAuthDatabase();

    const token = uuidv7();

    const key = await db
      .query<[CredentialRow]>([
        {
          sql: 'INSERT INTO api_keys (name, scope, token, expires_at, created_at, updated_at, deleted_at) VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING *;',
          params: [
            name,
            scope?.key ?? null,
            token,
            expiresAt?.getTime() ?? null,
            Date.now(),
            null,
            null,
          ],
        },
      ])
      .then(([{ rows }]) => rows[0]!);

    return {
      id: key.id.toString(),
      name: key.name,
      scope: key.scope,
      token: key.token,
      expiresAt: key.expires_at ? new Date(key.expires_at) : null,
      createdAt: new Date(key.created_at),
      updatedAt: key.updated_at ? new Date(key.updated_at) : null,
      deletedAt: key.deleted_at ? new Date(key.deleted_at) : null,
    } satisfies Credential;
  };

  public readonly update = async (
    id: string,
    opts: UpdateCredentialOptions,
  ): Promise<Credential> => {
    const { name, scope, expiresAt } = opts;

    const db = await this.getAuthDatabase();

    const updates: Partial<
      Record<'name' | 'scope' | 'expires_at' | 'updated_at', StatementParamValue>
    > = {
      updated_at: Date.now(),
    };

    if (name) updates.name = name;
    if (scope) updates.scope = scope.key;
    if (expiresAt) updates.expires_at = expiresAt.getTime();

    const key = await db
      .query<[CredentialRow]>([
        {
          sql: `UPDATE api_keys SET ${Object.keys(updates)
            .map((key) => `${key} = ?`)
            .join(', ')} WHERE id = ? RETURNING *;`,
          params: [...Object.values(updates), id],
        },
      ])
      .then(([{ rows }]) => rows[0]);

    // If the key was not found, throw an `InvalidCredentialsError`.
    if (!key) throw new InvalidCredentialsError();

    return {
      id: key.id.toString(),
      name: key.name,
      scope: key.scope,
      token: '*'.repeat(32),
      expiresAt: key.expires_at ? new Date(key.expires_at) : null,
      createdAt: new Date(key.created_at),
      updatedAt: key.updated_at ? new Date(key.updated_at) : null,
      deletedAt: key.deleted_at ? new Date(key.deleted_at) : null,
    } satisfies Credential;
  };

  public readonly delete = async (id: string): Promise<void> => {
    const db = await this.getAuthDatabase();

    const key = await db
      .query<[CredentialRow]>([
        {
          sql: 'UPDATE api_keys SET expires_at = ?, deleted_at = ? WHERE id = ? RETURNING *;',
          params: [
            // Explicitly set the expiration and deletion timestamps to a time
            // in the past to ensure that the API Key is invalidated immediately.
            Date.now() - 1,
            Date.now() - 1,
            id,
          ],
        },
      ])
      .then(([{ rows }]) => rows[0]);

    // If the key was not found, throw an `InvalidCredentialsError`.
    if (!key) throw new InvalidCredentialsError();
  };

  public readonly isValid = async (
    token: string | null | undefined,
  ): Promise<Credential> => {
    // If no token is provided, throw a `MissingCredentialsError`.
    if (!token) throw new MissingCredentialsError();

    // If the token is a static key, return it without a lookup.
    if (this.staticKeys.includes(token))
      return {
        id: crypto.randomUUID(),
        name: crypto.randomUUID(),
        scope: null,
        token,
        expiresAt: null,
        createdAt: new Date(),
        updatedAt: null,
        deletedAt: null,
      } satisfies Credential;

    const db = await this.getAuthDatabase();

    const key = await db
      .query<[CredentialRow]>([
        {
          sql: 'SELECT * FROM api_keys WHERE token = ?;',
          params: [token],
        },
      ])
      .then(([{ rows }]) => rows[0]);

    // If the key is not found, throw an `InvalidCredentialsError`.
    if (!key) throw new InvalidCredentialsError();

    // If the key is expired, throw an `ExpiredCredentialsError`.
    if (key.expires_at && key.expires_at < Date.now())
      throw new ExpiredCredentialsError();

    return {
      id: key.id.toString(),
      name: key.name,
      scope: key.scope,
      token: '*'.repeat(32),
      expiresAt: key.expires_at ? new Date(key.expires_at) : null,
      createdAt: new Date(key.created_at),
      updatedAt: key.updated_at ? new Date(key.updated_at) : null,
      deletedAt: key.deleted_at ? new Date(key.deleted_at) : null,
    } satisfies Credential;
  };

  public readonly hasAccess = async (
    token: string | null | undefined,
    resource: Selector | null | undefined,
  ): Promise<Credential> => {
    // If no token is provided, throw a `MissingCredentialsError`.
    if (!token) throw new MissingCredentialsError();

    // If the token is a static key, return it without a lookup.
    if (this.staticKeys.includes(token))
      return {
        id: crypto.randomUUID(),
        name: crypto.randomUUID(),
        scope: null,
        token,
        expiresAt: null,
        createdAt: new Date(),
        updatedAt: null,
        deletedAt: null,
      } satisfies Credential;

    const db = await this.getAuthDatabase();

    const key = await db
      .query<[CredentialRow]>([
        {
          sql: 'SELECT * FROM api_keys WHERE token = ?;',
          params: [token],
        },
      ])
      .then(([{ rows }]) => rows[0]);

    // If the key is not found, throw an `InvalidCredentialsError`.
    if (!key) throw new InvalidCredentialsError();

    // If the key is expired, throw an `ExpiredCredentialsError`.
    if (key.expires_at && key.expires_at < Date.now())
      throw new ExpiredCredentialsError();

    const apiKey = {
      id: key.id.toString(),
      name: key.name,
      scope: key.scope,
      token: '*'.repeat(32),
      expiresAt: key.expires_at ? new Date(key.expires_at) : null,
      createdAt: new Date(key.created_at),
      updatedAt: key.updated_at ? new Date(key.updated_at) : null,
      deletedAt: key.deleted_at ? new Date(key.deleted_at) : null,
    } satisfies Credential;

    // If no Resource is provided to validate access to, allow access.
    if (resource === undefined) return apiKey;

    // If the resolved API Key is not limited to a specific scope, allow access.
    if (!key.scope) return apiKey;

    // If root-access is requested but the API Key is scoped, deny access.
    if (resource === null) throw new InvalidCredentialsError();

    // If access to a specific Resource is requested, check if the Resource
    // lies within the scope of the API Key.
    if (!resource.key.startsWith(key.scope)) throw new InvalidCredentialsError();

    return apiKey;
  };
}
