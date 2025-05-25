import type { FC, PropsWithChildren } from 'hono/jsx';

export const Body: FC<PropsWithChildren> = ({ children }) => {
  return <div class='my-4 flex-1 overflow-y-auto px-6'>{children}</div>;
};
