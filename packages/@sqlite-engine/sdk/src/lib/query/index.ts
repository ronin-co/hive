import { StatementSchema } from '@/lib/query/lib/statement';
import { z } from 'zod';

export * from '@/lib/query/lib/statement';

/**
 * Serialized `Query`.
 */
export type Query = z.output<typeof QuerySchema>;

/**
 * Minimal input for a `Query`.
 */
export type QueryInput = z.input<typeof QuerySchema>;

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
  raw: z.boolean().default(false),
});
