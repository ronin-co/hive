import { createCookie } from 'react-router';

export const tokenCookie = createCookie('token', {
  maxAge: 7 * 24 * 60 * 60,
  secure: process.env.NODE_ENV === 'production',
  path: '/',
});
