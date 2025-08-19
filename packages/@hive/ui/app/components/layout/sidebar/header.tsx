import type { FunctionComponent } from 'react';
import { Link } from 'react-router';
import { HiveIcon } from '@/components/icon';
import { useSidebar } from '@/components/layout/sidebar/provider';
import { cn } from '@/utils/classes';

export const SidebarHeader: FunctionComponent = () => {
  const { collapsed } = useSidebar();

  return (
    <Link
      to='/'
      className={cn(
        'group/button truncatetext-muted-foreground relative flex w-full cursor-pointer select-none flex-row items-center gap-2.5 overflow-hidden text-sm outline-hidden ring-sidebar-ring transition-all duration-200 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground hover:duration-0 active:scale-99 disabled:pointer-events-none disabled:opacity-50 [&>span:last-child]:truncate [&>svg]:shrink-0',
        {
          'rounded-xl px-2.5 py-2': !collapsed,
          'rounded-md p-0': collapsed,
        },
      )}>
      <div className='flex size-8 shrink-0 items-center justify-center rounded-md bg-sidebar-primary text-sidebar-primary-foreground'>
        <HiveIcon size={18} />
      </div>

      <h1 className='truncate font-medium text-sidebar-foreground leading-tight'>Hive</h1>
    </Link>
  );
};
