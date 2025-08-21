import type { FunctionComponent, PropsWithChildren, ReactNode } from 'react';
import { type Breadcrumb, Breadcrumbs } from '@/components/breadcrumbs';
import { Sidebar } from '@/components/layout/sidebar';
import { cn } from '@/utils/classes';
import type { Selector } from '@hive/sdk/selector';

export const PageTitle: FunctionComponent<{
  hint?: ReactNode | null | undefined;
  title: ReactNode;
  actions?: ReactNode | null | undefined;
  breadcrumbs?: Array<Breadcrumb> | null | undefined;
}> = ({ hint, title, actions, breadcrumbs }) => {
  return (
    <div className='-mb-16'>
      {breadcrumbs && (
        <div className='border-sidebar-border border-b px-6 py-4'>
          <Breadcrumbs breadcrumbs={breadcrumbs} />
        </div>
      )}

      <div className='flex items-center justify-between gap-6 px-6 py-6'>
        <div className='flex flex-col gap-0.5'>
          {hint && <p className='text-muted-foreground text-xs'>{hint}</p>}

          <h1 className='font-medium text-2xl'>{title}</h1>
        </div>

        {actions && <div className='flex items-center gap-2'>{actions}</div>}
      </div>
    </div>
  );
};

export const PageBody: FunctionComponent<PropsWithChildren & { className?: string }> = ({
  children,
  className,
}) => {
  return (
    <div className='flex flex-1 justify-center px-6 pt-6 pb-36'>
      <div className={cn('flex w-full flex-col gap-10', className)}>{children}</div>
    </div>
  );
};

export const Page: FunctionComponent<
  PropsWithChildren & { auth: boolean; scope: Selector | null }
> = ({ children, auth, scope }) => {
  return (
    <>
      <Sidebar
        scope={scope}
        auth={auth}
      />

      <main className='flex flex-1 flex-col gap-10'>{children}</main>
    </>
  );
};
