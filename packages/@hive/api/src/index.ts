import { factory } from '@hive/server/factory';
import { hc } from 'hono/client';
import { GetIndex } from '@/lib/v1';
import { GetHealth } from '@/lib/v1/health';
import { GetResources, PostResources } from '@/lib/v1/resources';
import { DeleteResource, GetResource } from '@/lib/v1/resources/[key]';
import {
  GetResourceContents,
  PutResourceContents,
} from '@/lib/v1/resources/[key]/contents';
import { PostResourceFree } from '@/lib/v1/resources/[key]/free';
import {
  GetResourceMetadata,
  PutResourceMetadata,
} from '@/lib/v1/resources/[key]/metadata';
import { GetResourceResources } from '@/lib/v1/resources/[key]/resources';
import { GetResourceSize } from '@/lib/v1/resources/[key]/size';
import { PostTransactions } from '@/lib/v1/resources/[key]/transactions';
import { ErrorHandler, NotFoundHandler } from '@/middleware';

export const api = () =>
  factory
    .createApp()

    .get('/v1', ...GetIndex)
    .get('/v1/health', ...GetHealth)
    .get('/v1/resources', ...GetResources)
    .post('/v1/resources', ...PostResources)
    .get('/v1/resources/:key{.*?}/resources', ...GetResourceResources)
    .get('/v1/resources/:key{.*?}/size', ...GetResourceSize)
    .get('/v1/resources/:key{.*?}/metadata', ...GetResourceMetadata)
    .put('/v1/resources/:key{.*?}/metadata', ...PutResourceMetadata)
    .get('/v1/resources/:key{.*?}/contents', ...GetResourceContents)
    .put('/v1/resources/:key{.*?}/contents', ...PutResourceContents)
    .post('/v1/resources/:key{.*?}/transactions', ...PostTransactions)
    .post('/v1/resources/:key{.*?}/free', ...PostResourceFree)
    .get('/v1/resources/:key{.*?}', ...GetResource)
    .delete('/v1/resources/:key{.*?}', ...DeleteResource)

    .notFound(NotFoundHandler)
    .onError(ErrorHandler);

export type Api = typeof api;

export const client = hc<ReturnType<typeof api>>;
