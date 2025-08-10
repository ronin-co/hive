import type { FunctionComponent } from 'react';
import { Form, redirect } from 'react-router';
import { Button } from '@/components/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardTitle,
} from '@/components/card';
import { Input } from '@/components/input';
import { Label } from '@/components/label';
import { auth } from '@/utils/auth';
import { tokenCookie } from '@/utils/cookies';
import { HiveIcon } from '~/app/components/icon';
import type { Route } from './+types/sign-in';

export const meta = () => [
  { title: 'Sign In ⋅ Hive' },
  { name: 'description', content: 'Sign in to your Hive instance.' },
];

/**
 * Loader checking if the client is already authenticated.
 */
export async function loader({ request }: Route.LoaderArgs) {
  const { token } = await auth(request);
  if (token) return redirect('/');
}

/**
 * Action for validating the API key and setting the `token` Cookie.
 */
export async function action({ request }: Route.ActionArgs) {
  const formData = await request.formData();
  const token = formData.get('token');

  return redirect('/', {
    headers: {
      'Set-Cookie': await tokenCookie.serialize(token, {
        maxAge: 60 * 60 * 24 * 7,
      }),
    },
  });
}

const Page: FunctionComponent = () => {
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
          <div className='flex flex-col gap-6'>
            <div className='grid gap-2'>
              <Label htmlFor='token'>API Key</Label>
              <Input
                id='token'
                name='token'
                type='text'
                placeholder='app_4ba23bed31584f228e12ca045842bfe8'
                required
              />
            </div>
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
