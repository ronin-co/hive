import { ExpiredCredentialsError, InvalidCredentialsError } from '@hive/sdk/errors';
import type { FunctionComponent } from 'react';
import { data, Form, redirect, useActionData } from 'react-router';
import { Button } from '~/app/components/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardTitle,
} from '~/app/components/card';
import { HiveIcon } from '~/app/components/icon';
import { Input } from '~/app/components/input';
import { cn } from '~/app/utils/classes';
import { getContext } from '~/app/utils/context';
import { tokenCookie } from '~/app/utils/cookies';
import type { Route } from './+types/sign-in';

export const meta = () => [
  { title: 'Sign In ⋅ Hive' },
  { name: 'description', content: 'Sign in to your Hive instance.' },
];

export const loader = async ({ context }: Route.LoaderArgs) => {
  const ctx = await getContext(context);

  // If no `auth` instance is configured, redirect to `/`.
  if (!ctx.auth) return redirect('/');
};

/**
 * Action for validating the API Key and setting the `token` Cookie.
 */
export const action = async ({ request, context }: Route.ActionArgs) => {
  const ctx = await getContext(context);

  const formData = await request.formData();
  const token = formData.get('token') as string | undefined;

  // If no `auth` instance is configured, redirect to `/`.
  if (!ctx.auth) return redirect('/');

  // If no token is provided, return an error.
  if (!token)
    return data({
      errors: {
        token: 'API Key is required.',
      },
    });

  // Validate the provided token.
  return ctx.auth
    .validate({
      token,
      resource: undefined,
    })
    .then(async () => {
      return redirect('/', {
        headers: {
          'Set-Cookie': await tokenCookie.serialize(token, {
            maxAge: 60 * 60 * 24 * 30,
          }),
        },
      });
    })
    .catch((err) => {
      if (err.name === InvalidCredentialsError.name)
        return data({
          errors: {
            token: 'Invalid API Key.',
          },
        });

      if (err.name === ExpiredCredentialsError.name)
        return data({
          errors: {
            token: 'API Key has expired.',
          },
        });

      throw err;
    });
};

const Page: FunctionComponent = () => {
  const data = useActionData<typeof action>();

  return (
    <Card className='w-full max-w-sm'>
      <div className='flex flex-col items-center gap-5 px-6 py-3'>
        <div className='flex items-center justify-center gap-3'>
          <div className='flex aspect-square size-12 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground'>
            <HiveIcon size={24} />
          </div>
        </div>

        <div className='flex flex-col items-center gap-2'>
          <CardTitle>Sign In</CardTitle>
          <CardDescription>Please enter your API Key to continue.</CardDescription>
        </div>
      </div>

      <CardContent>
        <Form
          method='post'
          id='sign-in'>
          <div className='flex flex-col gap-2'>
            <p
              className={cn('font-medium text-sm', {
                'text-destructive': data?.errors?.token,
              })}>
              API Key
            </p>

            <Input
              id='token'
              name='token'
              type='text'
              placeholder='app_4ba23bed31584f228e12ca045842bfe8'
              required
            />

            {data?.errors?.token && (
              <p className='-mt-1 font-medium text-destructive text-xs'>
                {data.errors.token}
              </p>
            )}
          </div>
        </Form>
      </CardContent>

      <CardFooter className='flex-col gap-2'>
        <Button
          type='submit'
          form='sign-in'
          className='w-full'>
          Sign In
        </Button>
      </CardFooter>
    </Card>
  );
};

export default Page;
