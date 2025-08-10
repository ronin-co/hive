import { index, layout, prefix, type RouteConfig, route } from '@react-router/dev/routes';

export default [
  layout('pages/layout.tsx', [
    index('pages/index.tsx'),
    route('/storage', 'pages/storage.tsx'),
    route('/auth', 'pages/auth.tsx'),
    route('/preferences', 'pages/preferences.tsx'),
  ]),

  ...prefix('auth', [
    layout('pages/auth/layout.tsx', [
      route('/sign-in', 'pages/auth/sign-in.tsx'),
      route('/sign-out', 'pages/auth/sign-out.tsx'),
    ]),
  ]),
] satisfies RouteConfig;
