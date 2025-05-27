import { factory } from '@/lib/factory';
import { ErrorHandler, NotFoundHandler, logging, tracing } from '@/lib/middleware';
import { GetInstanceDetails } from '@/lib/routes';
import { ListResources } from '@/lib/routes/resources';
import { GetResourceDetails } from '@/lib/routes/resources/[key]';
import { GetResourceSchema } from '@/lib/routes/resources/[key]/schema';
import { CreateResource } from '@/lib/routes/resources/create';
import { GetServerDetails } from '@/lib/routes/server';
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

  .get('/server', ...GetServerDetails)
  .get('/storage', ...GetStorageDetails)

  .get('/resources', ...ListResources)
  .get('/resources/create', ...CreateResource)
  .get('/resources/:key{.*?}/schema', ...GetResourceSchema)
  .get('/resources/:key{.*?}', ...GetResourceDetails)

  .notFound(NotFoundHandler)
  .onError(ErrorHandler);

export type Ui = typeof ui;
