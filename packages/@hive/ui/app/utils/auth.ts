import { tokenCookie } from '@/utils/cookies';

export const auth = async (request: Request): Promise<{ token: string | null }> => {
  const header = request.headers.get('Cookie');
  const token = header ? await tokenCookie.parse(header) : null;

  return { token };
};
