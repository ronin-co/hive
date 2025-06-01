import { factory } from '@/lib/factory';
import { ErrorHandler, NotFoundHandler, logging, tracing } from '@/lib/middleware';
import { InstanceDetails } from '@/lib/routes';
import { ResourceList } from '@/lib/routes/resources';
import { ResourceDetails } from '@/lib/routes/resources/[key]';
import { ResourceDatabaseConsole } from '@/lib/routes/resources/[key]/console';
import { ResourceLog } from '@/lib/routes/resources/[key]/log';
import { ResourceDatabaseSchema } from '@/lib/routes/resources/[key]/schema';
import { CreateResource } from '@/lib/routes/resources/create';
import { ServerDetails } from '@/lib/routes/server';
import { StorageDetails } from '@/lib/routes/storage';
import { timing } from 'hono/timing';
import { AuthDetails } from '~/src/lib/routes/auth/index';

export * from '@/lib/factory';
export * from '@/lib/middleware';
export * from '@/lib/routes';

export const ui = factory
  .createApp()

  .use(timing({ totalDescription: '' }))
  .use(tracing())
  .use(logging())

  .get('/', ...InstanceDetails)

  .get('/server', ...ServerDetails)
  .get('/auth', ...AuthDetails)
  .get('/storage', ...StorageDetails)

  .get('/resources', ...ResourceList)
  .get('/resources/create', ...CreateResource)
  .get('/resources/:key{.*?}/schema', ...ResourceDatabaseSchema)
  .get('/resources/:key{.*?}/console', ...ResourceDatabaseConsole)
  .get('/resources/:key{.*?}/log', ...ResourceLog)
  .get('/resources/:key{.*?}', ...ResourceDetails)

  .notFound(NotFoundHandler)
  .onError(ErrorHandler);

export type Ui = typeof ui;
