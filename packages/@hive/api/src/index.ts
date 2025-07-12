import { timing } from 'hono/timing';
import { factory } from '@/lib/factory';
import { ErrorHandler, logging, NotFoundHandler, tracing } from '@/lib/middleware';
import { GetInstanceDetails } from '@/lib/routes';
import { GetHealth } from '@/lib/routes/health';
import { CreateResource, ListResources } from '@/lib/routes/resources';
import { DeleteResource, GetResourceDetails } from '@/lib/routes/resources/[key]';
import {
  GetResourceContents,
  SetResourceContents,
} from '@/lib/routes/resources/[key]/contents';
import { FreeResource } from '@/lib/routes/resources/[key]/free';
import { QueryResource } from '@/lib/routes/resources/[key]/query';
import { ListChildResources } from '@/lib/routes/resources/[key]/resources';
import { GetResourceSize } from '@/lib/routes/resources/[key]/size';
import {
  GetResourceMetadata,
  SetResourceMetadata,
} from './lib/routes/resources/[key]/metadata';

export * from '@/lib/client';
export * from '@/lib/factory';
export * from '@/lib/middleware';
export * from '@/lib/response';
export * from '@/lib/routes';

export const api = factory
  .createApp()

  .use(timing({ totalDescription: '' }))
  .use(tracing())
  .use(logging())

  .get('/', ...GetInstanceDetails)
  .get('/health', ...GetHealth)

  .get('/resources', ...ListResources)
  .put('/resources', ...CreateResource)
  .get('/resources/:key{.*?}/resources', ...ListChildResources)
  .get('/resources/:key{.*?}/size', ...GetResourceSize)
  .get('/resources/:key{.*?}/metadata', ...GetResourceMetadata)
  .put('/resources/:key{.*?}/metadata', ...SetResourceMetadata)
  .get('/resources/:key{.*?}/contents', ...GetResourceContents)
  .put('/resources/:key{.*?}/contents', ...SetResourceContents)
  .post('/resources/:key{.*?}/query', ...QueryResource)
  .post('/resources/:key{.*?}/free', ...FreeResource)
  .get('/resources/:key{.*?}', ...GetResourceDetails)
  .delete('/resources/:key{.*?}', ...DeleteResource)

  .notFound(NotFoundHandler)
  .onError(ErrorHandler);

export type Api = typeof api;
