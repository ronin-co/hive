import clsx from 'clsx';
import type { FunctionComponent } from 'react';
import { HiveIcon } from '@/components/icon';
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@/components/sidebar';

export interface Space {
  name: string;
  logo: React.ElementType;
  plan: string;
}

export const SpaceNav: FunctionComponent<{
  space: Space;
}> = ({ space }) => {
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton
          asChild
          className={clsx(
            'flex items-center gap-3 p-2 transition-[padding] duration-200 ease-linear',
          )}>
          <a
            href='/'
            className='flex w-full items-center gap-3'>
            <div className='flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground'>
              <HiveIcon size={18} />
            </div>

            <div className='grid flex-1 text-left text-sm leading-tight'>
              <span className='truncate font-medium'>{space.name}</span>
              {/* <span className='truncate text-muted-foreground text-xs'>{space.plan}</span> */}
            </div>
          </a>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  );
};
