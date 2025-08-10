import clsx from 'clsx';
import type { FunctionComponent } from 'react';

export const Skeleton: FunctionComponent<React.ComponentProps<'div'>> = ({
  className,
  ...props
}) => (
  <div
    data-slot='skeleton'
    className={clsx('animate-pulse rounded-md bg-accent', className)}
    {...props}
  />
);
