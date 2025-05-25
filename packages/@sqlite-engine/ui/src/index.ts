import { factory } from '@/lib/factory';
import { ErrorHandler, NotFoundHandler, logging, tracing } from '@/lib/middleware';
import { GetInstanceDetails } from '@/lib/routes';
import { ListResources } from '@/lib/routes/resources';
import { GetResourceDetails } from '@/lib/routes/resources/[key]';
import { GetResourceContents } from '@/lib/routes/resources/[key]/contents';
import { CreateResource } from '@/lib/routes/resources/create';
import { GetStorageDetails } from '@/lib/routes/storage';
import { timing } from 'hono/timing';

export * from '@/lib/factory';
export * from '@/lib/middleware';
export * from '@/lib/routes';

export const ui = factory
  .createApp()

  .use(timing({ totalDescription: '' }))
  .use(tracing())
  .use(logging())

  .get('/', ...GetInstanceDetails)

  .get('/storage', ...GetStorageDetails)

  .get('/resources', ...ListResources)
  .get('/resources/create', ...CreateResource)
  .get('/resources/:key{.*?}/contents', ...GetResourceContents)
  .get('/resources/:key{.*?}', ...GetResourceDetails)

  // .get('/resources', ...ListResources)
  // .put('/resources', ...CreateResource)
  // .get('/resources/:key{.*?}/resources', ...ListChildResources)
  // .get('/resources/:key{.*?}/size', ...GetResourceSize)
  // .get('/resources/:key{.*?}/hash', ...GetResourceHash)
  // .get('/resources/:key{.*?}/contents', ...GetResourceContents)
  // .put('/resources/:key{.*?}/contents', ...SetResourceContents)
  // .post('/resources/:key{.*?}/query', ...QueryResource)
  // .post('/resources/:key{.*?}/free', ...FreeResource)
  // .get('/resources/:key{.*?}', ...GetResourceDetails)
  // .delete('/resources/:key{.*?}', ...DeleteResource)

  .notFound(NotFoundHandler)
  .onError(ErrorHandler);

export type Ui = typeof ui;
