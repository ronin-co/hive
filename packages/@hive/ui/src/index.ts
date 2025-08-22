import { type Bindings, factory } from '@hive/server/factory';
import { serveStatic } from 'hono/bun';
import { createRequestHandler, type ServerBuild } from 'react-router';
import * as build from '~/build/server';
import { resolveAssetsDirectory } from './lib/assets';

declare module 'react-router' {
  interface AppLoadContext extends Bindings {}
}

export interface UiConfig {
  /**
   * Path to the directory containing the client-side assets.
   */
  assets: string;
}

const requestHandler = createRequestHandler(
  build as unknown as ServerBuild,
  'development',
);

export const ui = (config?: UiConfig | null | undefined) =>
  factory
    .createApp()

    .use(
      '/assets/*',
      serveStatic({
        root: config?.assets ?? resolveAssetsDirectory(),
        rewriteRequestPath: (path) => path.replace(/^\/assets/, ''),
      }),
    )
    .use('*', (c) => requestHandler(c.req.raw, c.env));

export type Ui = ReturnType<typeof ui>;
