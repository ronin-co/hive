import { factory } from '@hive/server/factory';
import { token } from '@hive/server/middleware';
import { hc } from 'hono/client';
import { GetIndex } from '@/v1';
import { GetHealth } from '@/v1/health';
import { GetResources, PostResources } from '@/v1/resources';
import { DeleteResource, GetResource } from '@/v1/resources/[key]';
import { GetContents, PutContents } from '@/v1/resources/[key]/contents';
import { GetResourceMetadata } from '@/v1/resources/[key]/metadata';
import { GetResources as GetResourceResources } from '@/v1/resources/[key]/resources';
import { PostTransactions } from '@/v1/resources/[key]/transactions';
import { KNOWN_ERRORS, serializeError } from '@hive/sdk/errors';
import { UnexpectedErrorEvent } from '@hive/sdk/events';
import { GetValidate } from '@/v1/auth/validate';

export const api = () =>
  factory
    .createApp()

    .use(token)

    .get('/v1', ...GetIndex)
    .get('/v1/health', ...GetHealth)
    .get('/v1/auth/validate', ...GetValidate)
    .get('/v1/resources', ...GetResources)
    .post('/v1/resources', ...PostResources)
    .get('/v1/resources/:key{.*?}/resources', ...GetResourceResources)
    .get('/v1/resources/:key{.*?}/metadata', ...GetResourceMetadata)
    .get('/v1/resources/:key{.*?}/contents', ...GetContents)
    .put('/v1/resources/:key{.*?}/contents', ...PutContents)
    .post('/v1/resources/:key{.*?}/transactions', ...PostTransactions)
    .get('/v1/resources/:key{.*?}', ...GetResource)
    .delete('/v1/resources/:key{.*?}', ...DeleteResource)

    .notFound((c) =>
      c.json(
        {
          data: null,
          error: serializeError(new Error('Not Found')),
        },
        {
          status: 404,
          statusText: 'Not Found',
        },
      ),
    )
    .onError((err, c) => {
      if (KNOWN_ERRORS.values().some((error) => err instanceof error)) {
        const status = 'status' in err ? (err.status as number) : 400;
        const statusText =
          'statusText' in err ? (err.statusText as string) : 'Bad Request';

        return c.json(
          {
            data: null,
            error: serializeError(err),
          },
          {
            status: status as 400 | 404 | 500,
            statusText,
          },
        );
      }

      if (!c.env.logger) console.error(err);

      c.env.logger?.error(`error processing request (${err.message})`, {
        module: 'api',
        trace: c.get('trace'),
        err: JSON.stringify(serializeError(err)),
      });

      c.env.onError?.(
        new UnexpectedErrorEvent({
          trace: c.get('trace'),
          error: err,
        }),
      );

      return c.json(
        {
          data: null,
          error: serializeError(new Error('An unexpected exception occurred.')),
        },
        {
          status: 500,
          statusText: 'Internal Server Error',
        },
      );
    });

export type Api = typeof api;

export const client = hc<ReturnType<typeof api>>;
