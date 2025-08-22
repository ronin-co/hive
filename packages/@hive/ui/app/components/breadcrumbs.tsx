import clsx from 'clsx';
import { MoreHorizontal } from 'lucide-react';
import { Fragment, type FunctionComponent, type ReactNode } from 'react';
import { Link } from 'react-router';
import { ChevronRightIcon } from '@/components/icon';

export interface Breadcrumb {
  label: ReactNode;
  href?: string | null | undefined;
}

export const Breadcrumbs: FunctionComponent<{
  breadcrumbs: Array<Breadcrumb>;
  className?: string;
}> = ({ breadcrumbs, className }) => (
  <nav
    aria-label='breadcrumb'
    data-slot='breadcrumb'
    className={className}>
    <ol
      data-slot='breadcrumb-list'
      className='flex flex-wrap items-center gap-1.5 break-words text-muted-foreground text-sm sm:gap-2.5'>
      {breadcrumbs.map((breadcrumb, index) => (
        <Fragment key={breadcrumb.href ?? index}>
          <Breadcrumb href={breadcrumb.href}>{breadcrumb.label}</Breadcrumb>
          {index < breadcrumbs.length - 1 && <BreadcrumbSeparator />}
        </Fragment>
      ))}
    </ol>
  </nav>
);

export const Breadcrumb: FunctionComponent<{
  children: ReactNode;
  href?: string | null | undefined;
}> = ({ children, href }) => (
  <li
    data-slot='breadcrumb-item'
    className='inline-flex items-center'>
    {href ? (
      <Link
        to={href}
        className='flex select-none items-center gap-1.5 transition-colors duration-200 hover:text-foreground hover:duration-0 active:scale-99'>
        {children}
      </Link>
    ) : (
      <span className='flex select-none items-center gap-1.5 font-normal text-muted-foreground'>
        {children}
      </span>
    )}
  </li>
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
    {children ?? <ChevronRightIcon />}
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
