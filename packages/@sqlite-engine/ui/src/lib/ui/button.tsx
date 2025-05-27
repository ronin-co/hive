import { clsx } from 'clsx';
import type { Child, FC } from 'hono/jsx';

export const Button: FC<{
  children?: Child;
  href: string;
  icon?: Child;
  size?: 'base' | 'sm';
  color?: 'primary' | 'danger';
}> = ({ children, href, icon, size = 'sm', color = 'primary' }) => (
  <a
    class={clsx(
      'inline-flex flex-row items-center border transition duration-300 hover:duration-0',
      {
        'px-2 py-0.5': children && !icon && size === 'sm',
        'px-3.5 py-1': children && !icon && size === 'base',
        'gap-0.5 py-0.5 pr-1 pl-0.5': children && icon && size === 'sm',
        'gap-1 py-1 pr-2 pl-1': children && icon && size === 'base',
        'p-0.5': !children && icon && size === 'sm',
        'p-1': !children && icon && size === 'base',
        'rounded-md text-xs': size === 'sm',
        'rounded-lg text-sm': size === 'base',
        'border-neutral-300 bg-neutral-100 text-neutral-600 hover:border-neutral-400 hover:bg-neutral-200 hover:text-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-400 dark:hover:border-neutral-600 dark:hover:bg-neutral-800 dark:hover:text-neutral-100':
          color === 'primary',
        'border-red-500 bg-red-500 text-white hover:border-red-600 hover:bg-red-600 dark:border-red-600 dark:bg-red-900/40 dark:text-white dark:hover:border-red-600 dark:hover:bg-red-900/70 dark:hover:text-white':
          color === 'danger',
      },
    )}
    href={href}>
    {icon} {children}
  </a>
);
