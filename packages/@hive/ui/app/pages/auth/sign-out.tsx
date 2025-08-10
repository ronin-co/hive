import { redirect } from 'react-router';
import { tokenCookie } from '@/utils/cookies';

export const meta = () => [
  { title: 'Sign Out ⋅ Hive' },
  { name: 'description', content: 'Sign out of your Hive instance.' },
];

export const loader = async () => {
  // Clear the `token` Cookie and redirect to `/`.
  return redirect('/', {
    headers: {
      'Set-Cookie': await tokenCookie.serialize('', {
        maxAge: 0,
      }),
    },
  });
};
