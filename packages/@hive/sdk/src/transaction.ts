import { z } from 'zod';

/**
 * List of keywords that indicate a Statement modifies the contents of the
 * Database it is executed on.
 */
const MODIFYING_KEYWORDS = [
  'INSERT ',
  'UPDATE ',
  'DELETE ',
  'ALTER ',
  'CREATE ',
  'DROP ',
];

/**
 * Very simple and yet to be improved utility function to check if a provided
 * Statement modifies the contents of the Database it is executed on.
 *
 * @param statement Statement to check.
 *
 * @returns Boolean indicating whether the Statement modifies the contents of
 * the Database it is executed on.
 */
export const isWrite = (statement: Statement): boolean =>
  MODIFYING_KEYWORDS.some((keyword) =>
    statement.sql.trim().toUpperCase().includes(keyword),
  );

/**
 * Value of a parameter that is applied to a statement when it is prepared.
 */
export type StatementParamValue =
  | string
  | bigint
  | number
  | boolean
  | null
  | Record<string, string | bigint | number | boolean | null>;

export const StatementParamValueSchema = z.any();

/**
 * List of parameter values to apply to a Statement.
 *
 * @example
 * ```ts
 * const res = await database.query<Account>([
 *   {
 *     sql: 'SELECT * FROM accounts WHERE id = ?;',
 *     params: [1],
 *   },
 * ]);
 * ```
 */
export type StatementParamList = Array<StatementParamValue>;

export const StatementParamListSchema = z.array(StatementParamValueSchema);

/**
 * Object containing a map of named parameters to apply to a Statement.
 *
 * @example
 * ```ts
 * const res = await database.query([
 *   {
 *     sql: 'SELECT * FROM accounts WHERE id = $id;',
 *     params: { id: 1 },
 *   },
 * ]);
 * ```
 */
export type StatementParamNamed = Record<string, StatementParamValue>;

export const StatementParamNamedSchema = z.record(z.string(), StatementParamValueSchema);

/**
 * Statements can be passed either as a string or as an object containing the
 * statement, optional parameters and method to use to execute the Statement.
 *
 * @example
 * ```ts
 * // Simple statement.
 * await database.query<User>(['SELECT * FROM users;']);
 * ```
 *
 * @example
 * ```ts
 * // Parameterized statement with positional parameters.
 * await database.query<User>([
 *   { sql: 'SELECT * FROM users WHERE handle = ?;', params: ['juri'] },
 * ]);
 * ```
 *
 * @example
 * ```ts
 * // Parameterized statement with named parameters.
 * await database.query<User>([
 *   { sql: 'SELECT * FROM users WHERE handle = $handle;', params: { handle: 'juri' } },
 * ]);
 * ```
 *
 * @example
 * ```ts
 * // Execute a Statement without returning any rows.
 * await database.query([
 *   { sql: 'DELETE FROM users WHERE handle = ?;', params: ['juri'], method: 'run' },
 * ]);
 * ```
 */
export type StatementInput =
  | string
  | {
      /**
       * SQL statement to execute.
       */
      sql: string;

      /**
       * Optional parameters to apply to the Statement.
       *
       * @default `undefined`
       */
      params?: StatementParamList | StatementParamNamed | null | undefined;

      /**
       * Method to use to execute the Statement.
       *
       * - `'all'`: Executes the Statement and returns all rows formatted as objects.
       * - `'run'`: Executes the Statement without returning any rows.
       * - `'get'`: Executes the Statement and returns the values of the first row.
       * - `'values'`: Executes the Statement and returns the values of all rows.
       *
       * @default `'all'`
       */
      method?: 'all' | 'run' | 'get' | 'values' | null | undefined;
    };

export const StatementInputSchema = z.union([
  z.string(),
  z.object({
    sql: z.string(),
    params: z
      .union([StatementParamListSchema, StatementParamNamedSchema])
      .nullable()
      .optional(),
    method: z.enum(['all', 'run', 'get', 'values']).nullable().default('all').optional(),
  }),
]);

/**
 * Statement to execute on a Database.
 */
export type Statement = {
  /**
   * SQL statement to execute.
   */
  sql: string;

  /**
   * Optional parameters to apply to the Statement.
   *
   * @default `undefined`
   */
  params: StatementParamList | StatementParamNamed | null;

  /**
   * Method to use to execute the Statement.
   *
   * - `'all'`: Executes the Statement and returns all rows formatted as objects.
   * - `'run'`: Executes the Statement without returning any rows.
   * - `'get'`: Executes the Statement and returns the values of the first row.
   * - `'values'`: Executes the Statement and returns the values of all rows.
   *
   * @default `'all'`
   */
  method: 'all' | 'run' | 'get' | 'values';
};

export const StatementSchema = z.union([
  z.string(),
  z.object({
    sql: z.string(),
    params: z.union([StatementParamListSchema, StatementParamNamedSchema]),
    method: z.enum(['all', 'run', 'get', 'values']),
  }),
]);

/**
 * Database row represented as an object.
 */
// biome-ignore lint/suspicious/noExplicitAny: TODO (@juriadams): Narrow.
export type RowObject = Record<any, any>;

export const RowObjectSchema = z.record(z.string(), StatementParamValueSchema);

/**
 * Database row represented as an Array of values.
 */
export type RowValues = Array<StatementParamValue>;

export const RowValuesSchema = z.array(StatementParamValueSchema);

/**
 * Result of a Statement, containing both a reference to the Statement that was
 * executed and the rows returned for it.
 */
export type StatementResult<T extends RowObject | RowValues> = {
  statement: Statement;
  rows: Array<T>;
};

export const StatementResultSchema = z.object({
  statement: StatementSchema,
  rows: z.union([RowObjectSchema, RowValuesSchema]),
});

/**
 * Transaction to execute on a Database.
 *
 * @example
 * ```ts
 * // Simple transaction.
 * await database.query<[User]>([
 *   'SELECT * FROM users;',
 * ]);
 *
 * // Transaction with mode.
 * await database.query<[User]>([
 *   'SELECT * FROM users;',
 * ], { mode: 'IMMEDIATE' });
 * ```
 */
export type TransactionInput =
  | Array<StatementInput>
  | {
      /**
       * Array of Statements to execute.
       */
      statements: Array<StatementInput>;

      /**
       * Mode to use for the Transaction.
       *
       * If `false`, Statements will be executed serially and **not rolled back**
       * upon failure.
       *
       * @default `'DEFERRED'`
       */
      mode?: 'DEFERRED' | 'IMMEDIATE' | 'EXCLUSIVE' | false | null | undefined;
    };

export const TransactionInputSchema = z.union([
  z.array(StatementInputSchema),
  z.object({
    statements: z.array(StatementInputSchema),
    mode: z
      .union([
        z.literal('DEFERRED'),
        z.literal('IMMEDIATE'),
        z.literal('EXCLUSIVE'),
        z.literal(false),
      ])
      .nullable()
      .default('DEFERRED')
      .optional(),
  }),
]);

/**
 * Transaction to execute on a Database.
 */
export type Transaction = {
  /**
   * Array of Statements to execute.
   */
  statements: Array<Statement>;

  /**
   * Mode to use for the Transaction.
   *
   * If `false`, Statements will be executed serially and **not rolled back**
   * upon failure.
   *
   * @default `'DEFERRED'`
   */
  mode: 'DEFERRED' | 'IMMEDIATE' | 'EXCLUSIVE' | false;
};

export const TransactionSchema = z.object({
  statements: z.array(StatementSchema),
  mode: z
    .union([
      z.literal('DEFERRED'),
      z.literal('IMMEDIATE'),
      z.literal('EXCLUSIVE'),
      z.literal(false),
    ])
    .default('DEFERRED'),
});

/**
 * Maps a tuple of Row types to a tuple of TransactionResult types.
 *
 * @example
 * ```ts
 * type Result = TransactionResult<[Account, Product]>
 * // Result is [TransactionResult<Account>, TransactionResult<Product>]
 * ```
 */
export type TransactionResult<T extends ReadonlyArray<RowObject | RowValues>> = {
  [K in keyof T]: StatementResult<T[K]>;
};
