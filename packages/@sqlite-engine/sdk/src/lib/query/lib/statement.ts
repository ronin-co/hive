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
export type StatementParamValue = z.output<typeof StatementParamValueSchema>;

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
export type StatementParamList = z.output<typeof StatementParamListSchema>;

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
export type StatementParamNamed = z.output<typeof StatementParamNamedSchema>;

export const StatementParamNamedSchema = z.record(StatementParamValueSchema);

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
export type Statement = z.output<typeof StatementSchema>;

export const StatementSchema = z.union([
  z.string(),
  z.object({
    sql: z.string(),
    params: z.union([StatementParamListSchema, StatementParamNamedSchema]),
  }),
]);

/**
 * Contents of a row returned by the database.
 */
export type Row = z.output<typeof RowSchema>;

export const RowSchema = z.record(StatementParamValueSchema);

/**
 * Result of a Statement.
 *
 * Contains both the Statement that was executed and the rows returned for it.
 */
export type StatementResult<T extends Row> = {
  [K in keyof T]: {
    statement: Statement;
    rows: Array<T[K]>;
  };
};

export const StatementResultSchema = z.object({
  statement: StatementSchema,
  rows: z.array(RowSchema),
});
