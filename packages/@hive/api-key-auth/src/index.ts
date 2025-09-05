import { Auth, type ValidateTokenOptions } from '@hive/sdk/auth';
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
import { uuidv7 } from 'uuidv7';

export const KEYS_TABLE_SCHEMA = `
  CREATE TABLE keys (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    key TEXT NOT NULL,
    scope TEXT,
    created_at INTEGER NOT NULL,
    expires_at INTEGER
  );
`;

export interface ApiKeyAuthConfig {
  /**
   * Storage instance to use for storing and retrieving the Database containing
   * the API keys.
   */
  storage: Storage;

  /**
   * Logger instance to use for logging.
   */
  logger?: Logger | null | undefined;
}

export interface Key {
  id: number;
  name: string;
  key: string;
  scope: string | null;
  created_at: number;
  expires_at: number | null;
}

export class ApiKeyAuth extends Auth {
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
  }

  public readonly start = async (): Promise<Database> => {
    if (this.database) return this.database;
    if (this.starting) return this.starting;

    // biome-ignore lint/suspicious/noAsyncPromiseExecutor: Desired behavior.
    this.starting = new Promise(async (resolve, reject) => {
      const selector = new Selector({ type: 'database', id: '.api-keys' });

      try {
        const existing = await this.storage.get(selector).catch((err) => {
          if (err instanceof ResourceNotFoundError) return null;

          throw err;
        });

        // If the Database already exists, store and return it.
        if (existing) {
          this.database = existing.resource;
          resolve(this.database as Database);

          return;
        }

        // Create and provision a new Database.
        this.database = (await this.storage.create(selector)).resource;
        await this.database.query([KEYS_TABLE_SCHEMA]);

        resolve(this.database as Database);

        return;
      } catch (err) {
        reject(err);
      }
    });

    return this.starting;
  };

  /**
   * Create a new API key.
   *
   * @param opts Options for creating the API Key.
   *
   * @returns Promise resolving the created API Key.
   */
  public readonly create = async (opts?: {
    name?: string | null | undefined;
    scope?: Selector | null | undefined;
    expires?: Date | null | undefined;
  }): Promise<string> => {
    const { name, scope, expires } = opts ?? {};

    const database = await this.start();

    const key = uuidv7();

    await database.query([
      {
        sql: 'INSERT INTO keys (name, key, scope, created_at, expires_at) VALUES (?, ?, ?, ?, ?);',
        params: [
          name ?? crypto.randomUUID(),
          key,
          scope?.key ?? null,
          Date.now(),
          expires?.getTime() ?? null,
        ],
      },
      {
        sql: 'CREATE INDEX IF NOT EXISTS idx_keys_key ON keys (key);',
      },
      {
        sql: 'CREATE INDEX IF NOT EXISTS idx_keys_scope ON keys (scope);',
      },
    ]);

    return key;
  };

  /**
   * Check the validity of an API Key and whether it has access to the
   * specified Resource.
   *
   * @param opts Object containing the `token` and `resource` to validate
   * access for.
   *
   * @returns Promise resolving the validated API Key.
   *
   * @throws `MissingCredentialsError` if no API Key is provided.
   * @throws `InvalidCredentialsError` if the provided API Key is invalid.
   * @throws `ExpiredCredentialsError` if the provided API Key has expired.
   */
  public readonly validate = async (
    opts: ValidateTokenOptions,
  ): Promise<{ scope: Selector['key'] | null }> => {
    const { token, resource } = opts;

    const database = await this.start();

    // If no token is provided, throw a `MissingCredentialsError`.
    if (!token) throw new MissingCredentialsError();

    const [
      {
        rows: [key],
      },
    ] = await database.query<[Key]>([
      {
        sql: 'SELECT * FROM keys WHERE key = ?;',
        params: [token],
      },
    ]);

    // If the key is not found, throw an `InvalidCredentialsError`.
    if (!key) throw new InvalidCredentialsError();

    // If the key is expired, throw an `ExpiredCredentialsError`.
    if (key.expires_at && key.expires_at < Date.now())
      throw new ExpiredCredentialsError();

    // If no Resource is provided to validate access to, allow access.
    if (resource === undefined) return { scope: key.scope };

    // If the resolved API Key is not limited to a specific scope, allow access.
    if (!key.scope) return { scope: null };

    // If root-access is requested but the API Key is scoped, deny access.
    if (resource === null) throw new InvalidCredentialsError();

    // If access to a specific Resource is requested, check if the Resource
    // lies within the scope of the API Key.
    if (!resource.key.startsWith(key.scope)) throw new InvalidCredentialsError();

    return { scope: key.scope };
  };

  /**
   * Invalidate an API Key, marking it as expired immediately.
   *
   * @param token API Key to invalidate.
   *
   * @returns Promise resolving the validated API Key.
   *
   * @throws `MissingCredentialsError` if no API Key is provided.
   * @throws `InvalidCredentialsError` if the provided API Key is invalid.
   * @throws `ExpiredCredentialsError` if the provided API Key has expired.
   */
  public readonly invalidate = async (token: string) => {
    const database = await this.start();

    const [
      {
        rows: [key],
      },
    ] = await database.query<[Key]>([
      {
        sql: 'UPDATE keys SET expires_at = ? WHERE key = ? RETURNING *;',
        params: [
          // Explicitly set the expiration to a Date in the past so that the key
          // is ensured to be invalidated immediately.
          Date.now() - 1,
          token,
        ],
      },
    ]);

    // If the key was not found, throw an `InvalidCredentialsError`.
    if (!key) throw new InvalidCredentialsError();
  };

  /**
   * Check if a provided API Key is valid, without checking its access.
   *
   * @param token API Key to check if exists for.
   *
   * @returns Promise resolving if the provided API Key is valid.
   *
   * @throws `InvalidCredentialsError` if the provided API Key is invalid.
   * @throws `ExpiredCredentialsError` if the provided API Key has expired.
   */
  public readonly exists = async (
    token: string,
  ): Promise<{ scope: Selector['key'] | null }> => {
    const database = await this.start();

    const [
      {
        rows: [key],
      },
    ] = await database.query<[Key]>([
      {
        sql: 'SELECT * FROM keys WHERE key = ?;',
        params: [token],
      },
    ]);

    // If the key is not found, throw an `InvalidCredentialsError`.
    if (!key) throw new InvalidCredentialsError();

    // If the key is expired, throw an `ExpiredCredentialsError`.
    if (key.expires_at && key.expires_at < Date.now())
      throw new ExpiredCredentialsError();

    return { scope: key.scope };
  };
}
