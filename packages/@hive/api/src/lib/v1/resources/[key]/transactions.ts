import { InvalidSelectorError, RequestError } from '@hive/sdk/errors';
import type { Selector } from '@hive/sdk/selector';
import {
  type Statement,
  type Transaction,
  type TransactionInput,
  TransactionInputSchema,
} from '@hive/sdk/transaction';
import { factory } from '@hive/server/factory';
import { auth, resource } from '@hive/server/middleware';
import { endTime, startTime } from 'hono/timing';
import { z } from 'zod';
import type { ApiResponse } from '@/response';

export const PostTransactions = factory.createHandlers(
  resource(),

  (c, next) => auth({ resource: c.get('resource')! })(c, next),

  async (c) => {
    const trace = c.get('trace');
    const selector = c.get('resource')!;

    startTime(c, 'processing');

    // Throw an `InvalidSelectorError` if an invalid Selector was provided.
    if (!['database', 'snapshot', 'branch'].includes(selector.type))
      throw new InvalidSelectorError(selector);

    const contentType = (c.req.header('content-type') ?? '').toLowerCase();

    let body: { transaction: TransactionInput };

    if (contentType.includes('application/json')) {
      body = z
        .object({
          transaction: TransactionInputSchema,
        })
        .parse(await c.req.json());
    } else if (contentType.includes('multipart/form-data')) {
      const form = await c.req.formData();
      const parsed = Object.fromEntries(form.entries());

      body = z
        .object({
          transaction: z
            .string()
            .transform((val) => TransactionInputSchema.parse(JSON.parse(val))),
        })
        .parse(parsed);
    } else {
      throw new RequestError(
        'Content-Type must be one of `application/json` or `multipart/form-data`.',
        {
          status: 415,
          statusText: 'Unsupported Media Type',
        },
      );
    }

    const statements = (
      Array.isArray(body.transaction) ? body.transaction : body.transaction.statements
    ).map((statement) => ({
      sql: typeof statement === 'string' ? statement : statement.sql,
      params: typeof statement === 'string' ? null : (statement.params ?? null),
      method: typeof statement === 'string' ? 'all' : (statement.method ?? 'all'),
    })) satisfies Array<Statement>;

    const transaction = {
      statements,
      mode: Array.isArray(body.transaction)
        ? 'DEFERRED'
        : (body.transaction.mode ?? 'DEFERRED'),
    } satisfies Transaction;

    const results = await c.env.storage.query(
      selector as Selector<'database' | 'snapshot' | 'branch'>,
      transaction,
      { trace },
    );

    endTime(c, 'processing');

    const res: ApiResponse<{
      resource: {
        key: string;
      };
      results: typeof results;
    }> = {
      data: {
        resource: {
          key: selector.key,
        },
        results,
      },
      error: null,
    };

    return c.json<typeof res>(res);
  },
);
