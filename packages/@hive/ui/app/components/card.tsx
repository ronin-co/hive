import clsx from 'clsx';
import type * as React from 'react';

export const Card: React.FunctionComponent<React.ComponentProps<'div'>> = ({
  className,
  ...props
}) => (
  <div
    data-slot='card'
    className={clsx(
      'flex flex-col gap-6 rounded-xl border bg-card py-6 text-card-foreground',
      className,
    )}
    {...props}
  />
);

export const CardHeader: React.FunctionComponent<React.ComponentProps<'div'>> = ({
  className,
  ...props
}) => (
  <div
    data-slot='card-header'
    className={clsx(
      '@container/card-header grid auto-rows-min grid-rows-[auto_auto] items-start gap-1.5 px-6 has-data-[slot=card-action]:grid-cols-[1fr_auto] [.border-b]:pb-6',
      className,
    )}
    {...props}
  />
);

export const CardTitle: React.FunctionComponent<React.ComponentProps<'div'>> = ({
  className,
  ...props
}) => (
  <div
    data-slot='card-title'
    className={clsx('font-medium leading-none', className)}
    {...props}
  />
);

export const CardDescription: React.FunctionComponent<React.ComponentProps<'div'>> = ({
  className,
  ...props
}) => (
  <div
    data-slot='card-description'
    className={clsx('text-muted-foreground text-sm', className)}
    {...props}
  />
);

export const CardAction: React.FunctionComponent<React.ComponentProps<'div'>> = ({
  className,
  ...props
}) => (
  <div
    data-slot='card-action'
    className={clsx(
      'col-start-2 row-span-2 row-start-1 self-start justify-self-end',
      className,
    )}
    {...props}
  />
);

export const CardContent: React.FunctionComponent<React.ComponentProps<'div'>> = ({
  className,
  ...props
}) => (
  <div
    data-slot='card-content'
    className={clsx('px-6', className)}
    {...props}
  />
);

export const CardFooter: React.FunctionComponent<React.ComponentProps<'div'>> = ({
  className,
  ...props
}) => (
  <div
    data-slot='card-footer'
    className={clsx('flex items-center px-6 [.border-t]:pt-6', className)}
    {...props}
  />
);
