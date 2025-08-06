import { factory } from '@hive/server/factory';
import { serveStatic } from 'hono/bun';
import { createRequestHandler, type ServerBuild } from 'react-router';
import * as build from '~/build/server';

export const ui = factory
  .createApp()

  .use('/assets/*', serveStatic({ root: '../build/client' }))
  .use('*', async (c) => {
    const requestHandler = createRequestHandler(build as ServerBuild, 'development');

    return await requestHandler(c.req.raw, c.env);
  });

export type Ui = typeof ui;
