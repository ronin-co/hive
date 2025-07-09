import {
  Auth,
  type Database,
  ExpiredCredentialsError,
  InvalidCredentialsError,
  type Logger,
  MissingCredentialsError,
  ResourceNotFoundError,
  Selector,
  type Storage,
} from '@sqlite-engine/sdk';
import { uuidv7 } from 'uuidv7';

export const KEYS_TABLE_SCHEMA = `
  CREATE TABLE keys (
    id INTEGER PRIMARY KEY,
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
      const selector = new Selector({ type: 'database', id: 'api-keys' });

      try {
        const existing = await this.storage.get(selector).catch((err) => {
          if (err instanceof ResourceNotFoundError) return null;
          throw err;
        });

        // If the Database already exists, store and return it.
        if (existing) {
          this.database = existing;
          resolve(this.database as Database);

          return;
        }

        // Create and provision a new Database.
        this.database = await this.storage.create(selector);
        await this.database.query({
          statements: [KEYS_TABLE_SCHEMA],
        });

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
    scope?: Selector | null | undefined;
    expires?: Date | null | undefined;
  }): Promise<string> => {
    const { scope, expires } = opts ?? {};

    const database = await this.start();

    const key = uuidv7();

    await database.query({
      statements: [
        {
          sql: 'INSERT INTO keys (key, scope, created_at, expires_at) VALUES (?, ?, ?, ?);',
          params: [key, scope?.key ?? null, Date.now(), expires?.getTime() ?? null],
        },
        {
          sql: 'CREATE INDEX IF NOT EXISTS idx_keys_key ON keys (key);',
          params: [],
        },
      ],
    });

    return key;
  };

  /**
   * Check the validity of an API Key and whether it has access to the
   * specified Resource.
   *
   * @param resource Resource to validate access for, `null` for root-access.
   * @param token API Key to validate access for.
   *
   * @returns Promise resolving the validated API Key.
   *
   * @throws `MissingCredentialsError` if no API Key is provided.
   * @throws `InvalidCredentialsError` if the provided API Key is invalid.
   * @throws `ExpiredCredentialsError` if the provided API Key has expired.
   */
  public readonly validate = async (resource: Selector | null, token: string | null) => {
    const database = await this.start();

    // If no token is provided, throw a `MissingCredentialsError`.
    if (!token) throw new MissingCredentialsError();

    const [
      {
        rows: [key],
      },
    ] = await database.query<[Key]>({
      statements: [
        {
          sql: 'SELECT * FROM keys WHERE key = ?;',
          params: [token],
        },
      ],
    });

    // If the key is not found, throw an `InvalidCredentialsError`.
    if (!key) throw new InvalidCredentialsError();

    // If the key is expired, throw an `ExpiredCredentialsError`.
    if (key.expires_at && key.expires_at < Date.now())
      throw new ExpiredCredentialsError();

    // If the resolved API Key is not limited to a specific scope, allow access.
    if (!key.scope) return;

    // If root access is requested but the API Key is scoped, deny.
    if (!resource) throw new InvalidCredentialsError();

    // If access to a specific Resource is requested, check if the key has access.
    if (resource && !resource.key.startsWith(key.scope))
      throw new InvalidCredentialsError();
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
    ] = await database.query<[Key]>({
      statements: [
        {
          sql: 'UPDATE keys SET expires_at = ? WHERE key = ? RETURNING *;',
          params: [
            // Explicitly set the expiration to a past Date so that the key
            // is ensured to be invalidated immediately.
            Date.now() - 1,
            token,
          ],
        },
      ],
    });

    // If the key was not found, throw an `InvalidCredentialsError`.
    if (!key) throw new InvalidCredentialsError();
  };
}
