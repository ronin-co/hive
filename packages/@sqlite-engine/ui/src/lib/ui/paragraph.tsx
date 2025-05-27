import { clsx } from 'clsx';
import type { Child, FC } from 'hono/jsx';

export const Paragraph: FC<{ children?: Child }> = ({ children }) => (
  <p class={clsx('text-neutral-400 text-sm dark:text-neutral-500')}>{children}</p>
);
