import { factory } from '@hive/server/factory';
import { token } from '@hive/server/middleware';
import { hc } from 'hono/client';
import { notFound, onError } from '@/middleware';
import { GetIndex } from '@/routes/v1';
import { GetHealth } from '@/routes/v1/health';
import { GetResources, PostResources } from '@/routes/v1/resources';
import { DeleteResource, GetResource } from '@/routes/v1/resources/[key]';
import {
  GetResourceContents,
  PutResourceContents,
} from '@/routes/v1/resources/[key]/contents';
import { PostResourceFree } from '@/routes/v1/resources/[key]/free';
import { GetResourceMetadata } from '@/routes/v1/resources/[key]/metadata';
import { GetResourceResources } from '@/routes/v1/resources/[key]/resources';
import { PostTransactions } from '@/routes/v1/resources/[key]/transactions';

export const api = () =>
  factory
    .createApp()

    .use(token)

    .get('/v1', ...GetIndex)
    .get('/v1/health', ...GetHealth)
    .get('/v1/resources', ...GetResources)
    .post('/v1/resources', ...PostResources)
    .get('/v1/resources/:key{.*?}/resources', ...GetResourceResources)
    .get('/v1/resources/:key{.*?}/metadata', ...GetResourceMetadata)
    .get('/v1/resources/:key{.*?}/contents', ...GetResourceContents)
    .put('/v1/resources/:key{.*?}/contents', ...PutResourceContents)
    .post('/v1/resources/:key{.*?}/transactions', ...PostTransactions)
    .post('/v1/resources/:key{.*?}/free', ...PostResourceFree)
    .get('/v1/resources/:key{.*?}', ...GetResource)
    .delete('/v1/resources/:key{.*?}', ...DeleteResource)

    .notFound(notFound)
    .onError(onError);

export type Api = typeof api;

export const client = hc<ReturnType<typeof api>>;
