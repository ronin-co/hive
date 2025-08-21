import { factory } from '@hive/server/factory';
import { hc } from 'hono/client';
import { GetInstanceDetails } from '@/lib/v1';
import { GetHealth } from '@/lib/v1/health';
import { CreateResource, ListResources } from '@/lib/v1/resources';
import { DeleteResource, GetResourceDetails } from '@/lib/v1/resources/[key]';
import {
  GetResourceContents,
  SetResourceContents,
} from '@/lib/v1/resources/[key]/contents';
import { FreeResource } from '@/lib/v1/resources/[key]/free';
import {
  GetResourceMetadata,
  SetResourceMetadata,
} from '@/lib/v1/resources/[key]/metadata';
import { QueryResource } from '@/lib/v1/resources/[key]/query';
import { ListChildResources } from '@/lib/v1/resources/[key]/resources';
import { GetResourceSize } from '@/lib/v1/resources/[key]/size';
import { ErrorHandler, NotFoundHandler } from '@/middleware';

export const api = () =>
  factory
    .createApp()

    .get('/v1', ...GetInstanceDetails)
    .get('/v1/health', ...GetHealth)
    .get('/v1/resources', ...ListResources)
    .put('/v1/resources', ...CreateResource)
    .get('/v1/resources/:key{.*?}/resources', ...ListChildResources)
    .get('/v1/resources/:key{.*?}/size', ...GetResourceSize)
    .get('/v1/resources/:key{.*?}/metadata', ...GetResourceMetadata)
    .put('/v1/resources/:key{.*?}/metadata', ...SetResourceMetadata)
    .get('/v1/resources/:key{.*?}/contents', ...GetResourceContents)
    .put('/v1/resources/:key{.*?}/contents', ...SetResourceContents)
    .post('/v1/resources/:key{.*?}/query', ...QueryResource)
    .post('/v1/resources/:key{.*?}/free', ...FreeResource)
    .get('/v1/resources/:key{.*?}', ...GetResourceDetails)
    .delete('/v1/resources/:key{.*?}', ...DeleteResource)

    .notFound(NotFoundHandler)
    .onError(ErrorHandler);

export type Api = typeof api;

export const client = hc<ReturnType<typeof api>>;
