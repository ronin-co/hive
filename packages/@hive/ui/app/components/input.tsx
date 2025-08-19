import clsx from 'clsx';
import type { FunctionComponent } from 'react';

export const Input: FunctionComponent<React.ComponentProps<'input'>> = ({
  className,
  type,
  ...props
}) => (
  <input
    type={type}
    data-slot='input'
    className={clsx(
      'flex w-full min-w-0 rounded-md border border-input bg-transparent px-3 py-2 text-base outline-none transition-[color,box-shadow] selection:bg-primary selection:text-primary-foreground file:inline-flex file:h-7 file:border-0 file:bg-transparent file:font-medium file:text-foreground file:text-sm placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm dark:bg-input/30',
      'focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50',
      'aria-invalid:border-destructive aria-invalid:bg-destructive/5 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40',
      className,
    )}
    {...props}
  />
);
