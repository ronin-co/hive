import type { Child, FC } from 'hono/jsx';

export const Bold: FC<{ children?: Child }> = ({ children }) => (
  <span class='font-medium text-neutral-900 dark:text-neutral-100'>{children}</span>
);
