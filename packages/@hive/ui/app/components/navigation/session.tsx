import type { FunctionComponent } from 'react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/dropdown-menu';
import { MoreIcon, SettingsIcon, SignOutIcon, UserIcon } from '@/components/icon';
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/sidebar';

export const SessionNav: FunctionComponent = () => {
  const { isMobile } = useSidebar();

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size='lg'
              className='data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground'>
              <div className='flex size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground'>
                <UserIcon size={18} />
              </div>

              <div className='grid flex-1 text-left text-sm leading-tight'>
                <span className='truncate font-medium'>Active Session</span>
                <span className='truncate text-muted-foreground text-xs'>127.0.0.1</span>
              </div>

              <span className='px-1.5'>
                <MoreIcon />
              </span>
            </SidebarMenuButton>
          </DropdownMenuTrigger>

          <DropdownMenuContent
            className='w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg'
            side={isMobile ? 'bottom' : 'right'}
            align='end'
            sideOffset={4}>
            <div className='flex flex-col items-center gap-2 px-6 py-4'>
              <div className='flex items-center justify-center gap-3'>
                <div className='flex aspect-square size-10 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground'>
                  <UserIcon size={22} />
                </div>
              </div>

              <div className='grid flex-1 text-center text-sm leading-tight'>
                <span className='truncate font-medium'>Active Session</span>
                <span className='truncate text-muted-foreground text-xs'>127.0.0.1</span>
              </div>
            </div>

            <DropdownMenuGroup>
              <DropdownMenuItem
                onClick={() => {
                  window.location.href = '/preferences';
                }}>
                <SettingsIcon size={18} />
                Preferences
              </DropdownMenuItem>
            </DropdownMenuGroup>

            <DropdownMenuSeparator />

            <DropdownMenuItem
              onClick={() => {
                window.location.href = '/auth/sign-out';
              }}>
              <SignOutIcon size={18} />
              Sign Out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
};
