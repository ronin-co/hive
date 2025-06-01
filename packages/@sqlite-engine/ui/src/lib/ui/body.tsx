import type { FC, PropsWithChildren } from 'hono/jsx';

export const Body: FC<PropsWithChildren> = ({ children }) => (
  <div class='mt-2.5 flex flex-1 flex-col items-center justify-start overflow-y-auto px-6 pb-36'>
    <div class='flex w-full max-w-[80rem] flex-col gap-8'>{children}</div>
  </div>
);
