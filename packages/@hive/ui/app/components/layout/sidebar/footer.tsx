import type { FunctionComponent } from 'react';
import { useNavigate } from 'react-router';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/dropdown-menu';
import { MoreIcon, SettingsIcon, SignOutIcon, UserIcon } from '@/components/icon';
import { useSidebar } from '@/components/layout/sidebar/provider';
import { cn } from '@/utils/classes';

export const SidebarFooter: FunctionComponent<{ auth: boolean }> = ({ auth }) => {
  const navigate = useNavigate();
  const { collapsed } = useSidebar();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type='button'
          className={cn(
            'group/button truncatetext-muted-foreground relative flex w-full cursor-pointer select-none flex-row items-center gap-2.5 overflow-hidden text-sm outline-hidden ring-sidebar-ring transition-all duration-200 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground hover:duration-0 active:scale-99 disabled:pointer-events-none disabled:opacity-50 [&>span:last-child]:truncate [&>svg]:shrink-0',
            {
              'rounded-xl px-2.5 py-2': !collapsed,
              'rounded-md p-0': collapsed,
            },
          )}>
          <div className='flex size-8 shrink-0 items-center justify-center rounded-md bg-sidebar-primary text-sidebar-primary-foreground'>
            <UserIcon size={18} />
          </div>

          <div className='grid flex-1 text-left text-sm leading-tight group-data-[collapsible=icon]:hidden'>
            <span className='truncate font-medium text-sidebar-foreground'>
              Active Session
            </span>
            <span className='truncate text-muted-foreground text-xs'>127.0.0.1</span>
          </div>

          <span className='px-1.5 text-muted-foreground group-data-[collapsible=icon]:hidden'>
            <MoreIcon />
          </span>
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        className='w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg'
        side='right'
        align='end'
        sideOffset={4}>
        <div className='flex flex-col items-center gap-2 px-6 py-4'>
          <div className='flex items-center justify-center gap-3'>
            <div className='flex aspect-square size-10 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground'>
              <UserIcon size={22} />
            </div>
          </div>

          <div className='grid flex-1 text-center text-sm leading-tight'>
            <span className='truncate font-medium text-sidebar-foreground'>
              Active Session
            </span>
            <span className='truncate text-muted-foreground text-xs'>127.0.0.1</span>
          </div>
        </div>

        <DropdownMenuItem
          onClick={() => {
            navigate('/preferences');
          }}>
          <SettingsIcon size={18} />
          Preferences
        </DropdownMenuItem>

        {auth && (
          <>
            <DropdownMenuSeparator />

            <DropdownMenuItem
              variant='destructive'
              onClick={() => {
                navigate('/auth/sign-out');
              }}>
              <SignOutIcon size={18} />
              Sign Out
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
