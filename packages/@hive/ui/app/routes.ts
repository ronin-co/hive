import { index, layout, prefix, type RouteConfig, route } from '@react-router/dev/routes';

export default [
  layout('pages/layout.tsx', [
    index('pages/index.tsx'),
    route('/metrics', 'pages/metrics/index.tsx'),
    route('/access', 'pages/access/index.tsx'),
    route('/preferences', 'pages/preferences/index.tsx'),

    ...prefix('resources', [
      route('/', 'pages/resources/index.tsx'),
      route('/*', 'pages/resources/[key]/index.tsx'),
    ]),
  ]),

  ...prefix('auth', [
    layout('pages/auth/layout.tsx', [
      route('/sign-in', 'pages/auth/sign-in.tsx'),
      route('/sign-out', 'pages/auth/sign-out.tsx'),
    ]),
  ]),

  route('*', 'pages/not-found.tsx'),
] satisfies RouteConfig;
