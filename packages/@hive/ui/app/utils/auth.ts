import { ExpiredCredentialsError, MissingCredentialsError } from '@hive/sdk/errors';
import type { Selector } from '@hive/sdk/selector';
import { type AppLoadContext, redirect } from 'react-router';
import { tokenCookie } from '@/utils/cookies';

export const auth = async (
  request: Request,
  context: AppLoadContext,
  target: Selector | null,
): Promise<{ scope: Selector['key'] | null } | Response> => {
  const header = request.headers.get('Cookie');
  const token = header ? await tokenCookie.parse(header) : null;

  // If no `auth` instance is configured, pass through.
  if (!context.auth) return { scope: null };

  // If no token is present, redirect to the sign-in page.
  if (!token) return redirect('/auth/sign-in');

  // If no token is present, authenticate.
  return context.auth.validate(target, token).catch(async (err) => {
    // If a `MissingCredentialsError` or `ExpiredCredentialsError` is thrown,
    // clear the token cookie and redirect to the sign-in page.
    if (err instanceof MissingCredentialsError || err instanceof ExpiredCredentialsError)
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
};
