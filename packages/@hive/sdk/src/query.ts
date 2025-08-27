import { z } from 'zod';

/**
 * Over-simplified function to check if an Array of Statements modifies the
 * contents of the Database they are executed on.
 *
 * @param statements Array of Statements to check.
 *
 * @returns Boolean indicating if the Array of Statements modifies the contents
 * of the Database they are executed on.
 */
export const isWrite = (statements: Array<Statement>): boolean =>
  statements.some((stmt) =>
    typeof stmt === 'string'
      ? MODIFYING_KEYWORDS.some((keyword) => stmt.toUpperCase().includes(keyword))
      : MODIFYING_KEYWORDS.some((keyword) => stmt.sql.toUpperCase().includes(keyword)),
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
 * List of values of parameters that are applied to a statement when it is
 * prepared.
 *
 * @example
 * ```ts
 * const res = await database.query<Account>([
 *   {
 *     statement: 'SELECT * FROM accounts WHERE id = ?;',
 *     params: [1],
 *   },
 * ]);
 * ```
 */
export type StatementParamList = Array<StatementParamValue>;

export const StatementParamListSchema = z.array(StatementParamValueSchema);

/**
 * Object containing a map of named parameters that are applied to a statement
 * when it is prepared.
 *
 * @example
 * ```ts
 * const res = await database.query([
 *   {
 *     statement: 'SELECT * FROM accounts WHERE id = $id;',
 *     params: { id: 1 },
 *   },
 * ]);
 * ```
 */
export type StatementParamNamed = Record<string, StatementParamValue>;

export const StatementParamNamedSchema = z.record(z.string(), StatementParamValueSchema);

/**
 * Statements can be submitted either as a string or as an object containing
 * both a `sql` and `params` property.
 *
 * @example
 * ```ts
 * // Simple statement.
 * await database.query(['SELECT * FROM users;']);
 * ```
 *
 * @example
 * ```ts
 * // Parameterized statement.
 * await database.query([
 *   { sql: 'SELECT * FROM users WHERE handle = ?;', params: ['juri'] },
 * ]);
 * ```
 *
 * @example
 * ```ts
 * // Named parameters.
 * await database.query([
 *   { sql: 'SELECT * FROM users WHERE handle = $handle;', params: { handle: 'juri' } },
 * ]);
 * ```
 */
export type Statement =
  | string
  | { sql: string; params?: StatementParamList | StatementParamNamed | null | undefined };

export const StatementSchema = z.union([
  z.string(),
  z.object({
    sql: z.string(),
    params: z.union([StatementParamListSchema, StatementParamNamedSchema]),
  }),
]);

/**
 * Contents of a row returned by the Database.
 */

// biome-ignore lint/suspicious/noExplicitAny: TODO (@juriadams): Narrow.
export type Row = Record<any, any>;

export const RowSchema = z.record(z.string(), StatementParamValueSchema);

/**
 * Result of a Statement.
 *
 * Contains both the Statement that was executed and the rows returned for it.
 */
export type StatementResult<T extends Row = Row> = {
  statement: Statement;
  rows: Array<T>;
};

export const StatementResultSchema = z.object({
  statement: StatementSchema,
  rows: z.array(RowSchema),
});

/**
 * Query to execute on a Database.
 */
export type Query = {
  /**
   * Array of Statements to execute on the Database.
   */
  statements: Array<Statement>;

  /**
   * Transaction mode to use for the Query.
   *
   * If `false`, queries will be executed serially and not rolled back
   * on failure.
   *
   * @default `'DEFERRED'`
   */
  transaction: 'DEFERRED' | 'IMMEDIATE' | 'EXCLUSIVE' | false;
};

export const QuerySchema = z.object({
  statements: z.array(StatementSchema).default([]),
  transaction: z
    .union([
      z.literal('DEFERRED'),
      z.literal('IMMEDIATE'),
      z.literal('EXCLUSIVE'),
      z.literal(false),
    ])
    .default('DEFERRED'),
});

/**
 * Maps a tuple of Row types to a tuple of StatementResult types.
 *
 * @example
 * ```ts
 * type Result = QueryResult<[Account, Product]>
 * // Result is [StatementResult<Account>, StatementResult<Product>]
 * ```
 */
export type QueryResult<T extends ReadonlyArray<Row>> = {
  [K in keyof T]: StatementResult<T[K]>;
};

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
