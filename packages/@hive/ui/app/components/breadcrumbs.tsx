import { Slot } from '@radix-ui/react-slot';
import clsx from 'clsx';
import { ChevronRight, MoreHorizontal } from 'lucide-react';
import type * as React from 'react';
import type { FunctionComponent } from 'react';

export const Breadcrumb: FunctionComponent<React.ComponentProps<'nav'>> = ({
  ...props
}) => (
  <nav
    aria-label='breadcrumb'
    data-slot='breadcrumb'
    {...props}
  />
);

export const BreadcrumbList: FunctionComponent<React.ComponentProps<'ol'>> = ({
  className,
  ...props
}) => (
  <ol
    data-slot='breadcrumb-list'
    className={clsx(
      'flex flex-wrap items-center gap-1.5 break-words text-muted-foreground text-sm sm:gap-2.5',
      className,
    )}
    {...props}
  />
);

export const BreadcrumbItem: FunctionComponent<React.ComponentProps<'li'>> = ({
  className,
  ...props
}) => (
  <li
    data-slot='breadcrumb-item'
    className={clsx('inline-flex items-center gap-1.5', className)}
    {...props}
  />
);

export const BreadcrumbLink: FunctionComponent<
  React.ComponentProps<'a'> & { asChild?: boolean }
> = ({ asChild, className, ...props }) => {
  const Comp = asChild ? Slot : 'a';

  return (
    <Comp
      data-slot='breadcrumb-link'
      className={clsx(
        'select-none transition-colors duration-200 hover:text-foreground hover:duration-0 active:scale-99',
        className,
      )}
      {...props}
    />
  );
};

export const BreadcrumbPage: FunctionComponent<React.ComponentProps<'span'>> = ({
  className,
  ...props
}) => (
  <span
    data-slot='breadcrumb-page'
    aria-disabled='true'
    aria-current='page'
    className={clsx('font-normal text-foreground', className)}
    {...props}
  />
);

export const BreadcrumbSeparator: FunctionComponent<React.ComponentProps<'li'>> = ({
  children,
  className,
  ...props
}: React.ComponentProps<'li'>) => (
  <li
    data-slot='breadcrumb-separator'
    role='presentation'
    aria-hidden='true'
    className={clsx('[&>svg]:size-3.5', className)}
    {...props}>
    {children ?? <ChevronRight />}
  </li>
);

export const BreadcrumbEllipsis: FunctionComponent<React.ComponentProps<'span'>> = ({
  className,
  ...props
}: React.ComponentProps<'span'>) => (
  <span
    data-slot='breadcrumb-ellipsis'
    role='presentation'
    aria-hidden='true'
    className={clsx('flex size-9 items-center justify-center', className)}
    {...props}>
    <MoreHorizontal className='size-4' />
    <span className='sr-only'>More</span>
  </span>
);
