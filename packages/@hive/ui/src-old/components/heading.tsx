import { clsx } from 'clsx';
import type { Child, FC } from 'hono/jsx';

export const Heading: FC<{ children?: Child }> = ({ children }) => (
  <h1 class={clsx('font-medium text-2xl text-neutral-900 dark:text-neutral-100')}>
    {children}
  </h1>
);
