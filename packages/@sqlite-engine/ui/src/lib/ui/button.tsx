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
    href={href}
    class={clsx('inline-block p-px transition duration-300 hover:duration-0', {
      'rounded-[6px]': size === 'sm',
      'rounded-[8px]': size === 'base',
      'bg-gradient-to-b from-neutral-100 to-neutral-300 hover:brightness-90 active:brightness-80 dark:from-neutral-900 dark:to-neutral-900 dark:text-neutral-100':
        color === 'primary',
      'bg-gradient-to-b from-red-500 to-red-600 hover:brightness-110 active:brightness-90 dark:from-red-900 dark:to-red-900':
        color === 'danger',
    })}>
    <span
      class={clsx('inline-block p-px', {
        'rounded-[5px] shadow': size === 'sm',
        'rounded-[7px] shadow-md': size === 'base',
        'bg-gradient-to-b from-neutral-50 to-neutral-100 shadow-neutral-500/20 dark:from-neutral-600 dark:to-neutral-800':
          color === 'primary',
        'bg-gradient-to-b from-red-400 to-red-500 shadow-red-600/10 dark:from-red-500 dark:to-red-700':
          color === 'danger',
      })}>
      <span
        class={clsx('inline-flex flex-row items-center', {
          'rounded-[4px]': size === 'sm',
          'rounded-[6px]': size === 'base',

          'px-1.5 py-px': children && !icon && size === 'sm',
          'px-3.5 py-1': children && !icon && size === 'base',

          'gap-0.5 py-0.5 pr-1 pl-0.5': children && icon && size === 'sm',
          'gap-1 py-1 pr-2 pl-1': children && icon && size === 'base',

          'p-0.5': !children && icon && size === 'sm',
          'p-1': !children && icon && size === 'base',

          'text-xs': size === 'sm',
          'text-sm': size === 'base',

          'bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300':
            color === 'primary',
          'bg-red-500 text-white dark:bg-red-700': color === 'danger',
        })}>
        {icon} {children}
      </span>
    </span>
  </a>
);
