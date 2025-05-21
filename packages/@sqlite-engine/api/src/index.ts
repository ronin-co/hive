import { factory } from '@/lib/factory';
import { ErrorHandler, NotFoundHandler, logging, tracing } from '@/lib/middleware';
import {
  BranchDatabaseHandler,
  CreateBranchHandler,
  CreateDatabaseHandler,
  CreateSnapshotHandler,
  DeleteBranchHandler,
  DeleteDatabaseHandler,
  DeleteSnapshotHandler,
  FreeBranchHandler,
  FreeDatabaseHandler,
  FreeSnapshotHandler,
  GetBranchContentsHandler,
  GetBranchDetailsHandler,
  GetBranchHashHandler,
  GetBranchSizeHandler,
  GetDatabaseContentsHandler,
  GetDatabaseDetailsHandler,
  GetDatabaseHashHandler,
  GetDatabaseSizeHandler,
  GetSnapshotContentsHandler,
  GetSnapshotDetailsHandler,
  GetSnapshotHashHandler,
  GetSnapshotSizeHandler,
  IndexHandler,
  ListBranchesHandler,
  ListDatabasesHandler,
  ListSnapshotsHandler,
  MergeBranchHandler,
  QueryBranchHandler,
  QueryDatabaseHandler,
  QuerySnapshotHandler,
  RestoreSnapshotHandler,
  SetBranchContentsHandler,
  SetDatabaseContentsHandler,
  SetSnapshotContentsHandler,
  SnapshotDatabaseHandler,
} from '@/lib/routes';
import { CacheHandler } from '@/lib/routes/cache';
import { HealthHandler } from '@/lib/routes/health';
import { timing } from 'hono/timing';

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

  .get('/', ...IndexHandler)
  .get('/health', ...HealthHandler)
  .get('/cache', ...CacheHandler)

  .put('/databases', ...CreateDatabaseHandler)
  .get('/databases', ...ListDatabasesHandler)
  .get('/databases/:database', ...GetDatabaseDetailsHandler)
  .get('/databases/:database/size', ...GetDatabaseSizeHandler)
  .get('/databases/:database/hash', ...GetDatabaseHashHandler)
  .get('/databases/:database/contents', ...GetDatabaseContentsHandler)
  .put('/databases/:database/contents', ...SetDatabaseContentsHandler)
  .post('/databases/:database/query', ...QueryDatabaseHandler)
  .post('/databases/:database/free', ...FreeDatabaseHandler)
  .delete('/databases/:database', ...DeleteDatabaseHandler)
  .post('/databases/:database/snapshot', ...SnapshotDatabaseHandler)
  .post('/databases/:database/branch', ...BranchDatabaseHandler)

  .put('/databases/:database/snapshots', ...CreateSnapshotHandler)
  .get('/databases/:database/snapshots', ...ListSnapshotsHandler)
  .get('/databases/:database/snapshots/:snapshot', ...GetSnapshotDetailsHandler)
  .get('/databases/:database/snapshots/:snapshot/size', ...GetSnapshotSizeHandler)
  .get('/databases/:database/snapshots/:snapshot/hash', ...GetSnapshotHashHandler)
  .get('/databases/:database/snapshots/:snapshot/contents', ...GetSnapshotContentsHandler)
  .put('/databases/:database/snapshots/:snapshot/contents', ...SetSnapshotContentsHandler)
  .post('/databases/:database/snapshots/:snapshot/query', ...QuerySnapshotHandler)
  .post('/databases/:database/snapshots/:snapshot/free', ...FreeSnapshotHandler)
  .delete('/databases/:database/snapshots/:snapshot', ...DeleteSnapshotHandler)
  .post('/databases/:database/snapshots/:snapshot/restore', ...RestoreSnapshotHandler)

  .put('/databases/:database/branches', ...CreateBranchHandler)
  .get('/databases/:database/branches', ...ListBranchesHandler)
  .get('/databases/:database/branches/:branch', ...GetBranchDetailsHandler)
  .get('/databases/:database/branches/:branch/size', ...GetBranchSizeHandler)
  .get('/databases/:database/branches/:branch/hash', ...GetBranchHashHandler)
  .get('/databases/:database/branches/:branch/contents', ...GetBranchContentsHandler)
  .put('/databases/:database/branches/:branch/contents', ...SetBranchContentsHandler)
  .post('/databases/:database/branches/:branch/query', ...QueryBranchHandler)
  .post('/databases/:database/branches/:branch/free', ...FreeBranchHandler)
  .delete('/databases/:database/branches/:branch', ...DeleteBranchHandler)
  .post('/databases/:database/branches/:branch/merge', ...MergeBranchHandler)

  .notFound(NotFoundHandler)
  .onError(ErrorHandler);

export type Api = typeof api;
