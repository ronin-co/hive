import { factory } from '@hive/server/factory';
import { Index } from '~/app/pages/index';
import { Server } from '@/pages/server';
import { Storage } from '@/pages/storage';
import { Resources } from '@/pages/resources';
import { CreateResource } from '@/pages/resources/create';
import { Resource } from '@/pages/resources/[key]';
import { ResourceConsole } from '@/pages/resources/[key]/console';
import { ResourceExplore } from '@/pages/resources/[key]/explore';

export const ui = factory
  .createApp()

  .get('/', ...Index)
  .get('/server', ...Server)
  .get('/storage', ...Storage)
  .get('/resources', ...Resources)
  .get('/resources/create', ...CreateResource)
  .get('/resources/:key{.*?}/explore', ...ResourceExplore)
  .get('/resources/:key{.*?}/console', ...ResourceConsole)
  .get('/resources/:key{.*?}', ...Resource);

// .notFound(NotFoundHandler)
// .onError(ErrorHandler);

export type Ui = typeof ui;
