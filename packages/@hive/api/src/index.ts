import { timing } from 'hono/timing';
import { factory } from '@/lib/factory';
import { ErrorHandler, logging, NotFoundHandler, tracing } from '@/lib/middleware';
import { GetInstanceDetails } from '~/src/lib/routes/v1';
import { GetHealth } from '~/src/lib/routes/v1/health';
import { CreateResource, ListResources } from '~/src/lib/routes/v1/resources';
import { DeleteResource, GetResourceDetails } from '~/src/lib/routes/v1/resources/[key]';
import {
  GetResourceContents,
  SetResourceContents,
} from '~/src/lib/routes/v1/resources/[key]/contents';
import { FreeResource } from '~/src/lib/routes/v1/resources/[key]/free';
import {
  GetResourceMetadata,
  SetResourceMetadata,
} from '~/src/lib/routes/v1/resources/[key]/metadata';
import { QueryResource } from '~/src/lib/routes/v1/resources/[key]/query';
import { ListChildResources } from '~/src/lib/routes/v1/resources/[key]/resources';
import { GetResourceSize } from '~/src/lib/routes/v1/resources/[key]/size';

export const api = factory
  .createApp()

  .use(timing({ totalDescription: '' }))
  .use(tracing())
  .use(logging())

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
