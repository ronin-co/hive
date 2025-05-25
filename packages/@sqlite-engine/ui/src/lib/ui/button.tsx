import { clsx } from 'clsx';
import type { Child, FC } from 'hono/jsx';

export const Button: FC<{ children?: Child; href: string; icon?: Child }> = ({
  children,
  href,
  icon,
}) => (
  <a
    class={clsx(
      'flex flex-row items-center rounded-md border border-gray-200 text-gray-800 text-xs hover:border-gray-300 hover:bg-gray-100 hover:text-gray-900',
      {
        'px-2 py-0.5': children && !icon,
        'gap-0.5 px-1 py-0.5': children && icon,
        'p-0.5': !children && icon,
      },
    )}
    href={href}>
    {icon} {children}
  </a>
);
