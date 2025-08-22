import type { Selector } from '@hive/sdk/selector';
import type { FunctionComponent } from 'react';
import { SidebarBody } from '@/components/layout/sidebar/body';
import { SidebarFooter } from '@/components/layout/sidebar/footer';
import { SidebarHeader } from '@/components/layout/sidebar/header';
import { useSidebar } from '@/components/layout/sidebar/provider';
import { cn } from '@/utils/classes';

export const Sidebar: FunctionComponent<{
  auth: boolean;
  scope: Selector | null;
}> = ({ auth, scope }) => {
  const { collapsed, setCollapsed } = useSidebar();

  return (
    <aside
      className={cn(
        'relative flex-shrink-0 border-sidebar-border border-r bg-sidebar transition-[width] duration-200',
        {
          'w-64': !collapsed,
          'w-12': collapsed,
        },
      )}
      data-collapsed={collapsed}>
      {/* Sidebar Content */}
      <div className='flex h-full flex-col gap-8 p-2'>
        <SidebarHeader />
        <SidebarBody scope={scope} />
        <SidebarFooter auth={auth} />
      </div>

      {/* Sidebar Rail */}
      <button
        type='button'
        className={cn(
          'absolute inset-y-0 right-0 flex w-[11px] translate-x-[50%] justify-center bg-sidebar-border/50 opacity-0 duration-200 hover:opacity-100',
          {
            'cursor-e-resize': collapsed,
            'cursor-w-resize': !collapsed,
          },
        )}
        onClick={() => setCollapsed(!collapsed)}>
        <div className='h-full w-px bg-sidebar-border' />
      </button>
    </aside>
  );
};
