import { Links, Meta, Outlet, Scripts, ScrollRestoration } from 'react-router';

import type { Route } from './+types/root';
import './app.css';
import type { FunctionComponent, ReactNode } from 'react';
import { WarningIcon } from '@/components/icon';
import { Toaster } from '@/components/toaster';
import { Card, CardDescription, CardTitle } from './components/card';
import { ThemeProvider } from './components/theme-provider';

export const links: Route.LinksFunction = () => [
  { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
  {
    rel: 'preconnect',
    href: 'https://fonts.gstatic.com',
    crossOrigin: 'anonymous',
  },
  {
    rel: 'stylesheet',
    href: 'https://fonts.googleapis.com/css2?family=Geist:wght@100..900&family=Instrument+Serif:ital@0;1&display=swap',
  },
];

export const Layout: FunctionComponent<
  Route.ComponentProps & { children: ReactNode }
> = ({ children }) => {
  return (
    <html lang='en'>
      <head>
        <meta charSet='utf-8' />
        <meta
          name='viewport'
          content='width=device-width, initial-scale=1'
        />
        <Meta />
        <Links />
      </head>

      <body>
        <ThemeProvider>{children}</ThemeProvider>

        <Toaster />
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
};

export const ErrorBoundary: FunctionComponent<Route.ErrorBoundaryProps> = ({ error }) => {
  const stack =
    import.meta.env.DEV && error instanceof Error
      ? error.stack
      : 'An unexpected error occurred rendering this page.';

  return (
    <div className='flex h-screen w-screen items-center justify-center bg-background text-foreground'>
      <Card>
        <div className='flex flex-col items-center gap-5 px-6 py-3'>
          <div className='flex items-center justify-center gap-3'>
            <div className='flex aspect-square size-12 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground'>
              <WarningIcon size={24} />
            </div>
          </div>

          <div className='flex flex-col items-center gap-2'>
            <CardTitle>An unexpected error occurred.</CardTitle>

            <CardDescription>
              Something went wrong while rendering this page. Please try again.
            </CardDescription>
          </div>

          {stack && (
            <pre className='w-full text-sm'>
              <code>{stack}</code>
            </pre>
          )}
        </div>
      </Card>
    </div>
  );
};

const App: FunctionComponent<Route.ComponentProps> = () => <Outlet />;

export default App;
