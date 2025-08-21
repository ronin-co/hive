import { Selector } from '@hive/sdk/selector';
import type { FunctionComponent } from 'react';
import { Outlet, redirect } from 'react-router';
import { SidebarProvider } from '@/components/layout/sidebar/provider';
import { getContext } from '@/utils/context';
import type { Route } from '../+types/root';
import { Page } from '../components/layout/page';
import { tokenCookie } from '../utils/cookies';
import {
  ExpiredCredentialsError,
  InvalidCredentialsError,
  MissingCredentialsError,
} from '@hive/sdk/errors';

const PAGE_REGEX = /^(.*?)(\/explore|\/console)?$/;

/**
 * Loading ensuring that every nested route can only be accessed with a valid
 * token provided.
 */
export const loader = async ({ request, params, context }: Route.LoaderArgs) => {
  // Extract the key of the Resource that is being accessed.
  // If not Resource is being accessed, `key` has a value of `null`.
  const match = params['*']?.match(PAGE_REGEX);
  const target = match?.[1] || params['*'] || null;

  const ctx = await getContext(context);
  const header = request.headers.get('Cookie');
  const token = header ? await tokenCookie.parse(header) : null;

  // If no `auth` instance is configured, pass through.
  if (!ctx.auth) return { auth: { enabled: false, scope: null, target } };

  // If no `token` cookie is present, redirect to the sign-in page.
  if (!token) return redirect('/auth/sign-in');

  const res = await (target
    ? // If a specific Resource is being accessed, validate access for it.
      ctx.auth.validate(new Selector(target), token)
    : // If no specific Resource is being accessed, validate that the token
      // exists and has not been invalidated.
      ctx.auth.exists(token)
  ).catch(async (err) => {
    // If a `MissingCredentialsError` or `ExpiredCredentialsError` is thrown,
    // clear the token cookie and redirect to the sign-in page.
    if (
      err.name === MissingCredentialsError.name ||
      err.name === ExpiredCredentialsError.name ||
      err.name === InvalidCredentialsError.name
    )
      return redirect('/auth/sign-in', {
        headers: {
          'Set-Cookie': await tokenCookie.serialize(null, {
            maxAge: 0,
            path: '/',
          }),
        },
      });

    throw err;
  });

  // If the `auth` middleware returns a `Response` (redirect), return it.
  if (res instanceof Response) return res;

  return { auth: { enabled: true, scope: res.scope, target } };
};

const Layout: FunctionComponent<
  Omit<Route.ComponentProps, 'loaderData'> & {
    loaderData: {
      auth: { enabled: boolean; scope: string | null; target: string | null };
    };
  }
> = ({ loaderData }) => {
  const { auth } = loaderData;

  return (
    <SidebarProvider>
      <Page
        auth={auth.enabled}
        scope={auth.scope ? new Selector(auth.scope) : null}>
        <Outlet />
      </Page>
    </SidebarProvider>
  );
};

export default Layout;
