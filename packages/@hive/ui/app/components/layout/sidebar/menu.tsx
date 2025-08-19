import {
  type FunctionComponent,
  type PropsWithChildren,
  type ReactNode,
  useMemo,
  useState,
} from 'react';
import { Link, useLocation } from 'react-router';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/collapsible';
import { ChevronRightIcon } from '@/components/icon';
import { useSidebar } from '@/components/layout/sidebar/provider';
import { cn } from '@/utils/classes';

export const SidebarItemGroup: FunctionComponent<{
  children: ReactNode;
  label?: ReactNode;
}> = ({ children, label }) => {
  const { collapsed } = useSidebar();

  return (
    <ul
      data-slot='sidebar-group'
      data-sidebar='group'
      className='relative flex w-full min-w-0 flex-col gap-1'>
      {label && (
        <h2
          className={cn(
            'mb-1 select-none px-2 text-muted-foreground text-xs transition',
            {
              'opacity-100': !collapsed,
              'opacity-0': collapsed,
            },
          )}>
          {label}
        </h2>
      )}

      {children}
    </ul>
  );
};

export const NestedSidebarItemGroup: FunctionComponent<PropsWithChildren> = ({
  children,
}) => {
  return (
    <ul className='mt-1 ml-4.5 flex min-w-0 flex-col gap-1 border-sidebar-border border-l pl-2.5'>
      {children}
    </ul>
  );
};

export const SidebarItem: FunctionComponent<{
  href: string;
  icon?: ReactNode | ((open: boolean) => ReactNode) | null | undefined;
  children: ReactNode;
  collapsable?: ReactNode | null | undefined;
  defaultOpen?: boolean | null | undefined;
}> = ({ href, icon = null, children, collapsable = null, defaultOpen = false }) => {
  const location = useLocation();

  const [isOpen, setIsOpen] = useState<boolean>(defaultOpen ?? false);

  const [isActive, hasActiveChild] = useMemo(
    () => [
      // Whether the current item is active.
      location.pathname === href,

      // Whether the current item has an active child.
      href === '/' ? location.pathname === '/' : location.pathname.startsWith(href),
    ],
    [href, location.pathname],
  );

  return collapsable ? (
    <li
      data-slot='sidebar-menu-item'
      data-sidebar='menu-item'
      className='group/menu-item relative'>
      <Collapsible
        onOpenChange={setIsOpen}
        open={isOpen}
        asChild>
        <div>
          <div
            className={cn(
              'group/item flex flex-row rounded-md text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
              {
                'bg-sidebar-accent': isActive,
                'text-sidebar-accent-foreground': hasActiveChild,
              },
            )}>
            <CollapsibleTrigger asChild>
              <button
                type='button'
                className='group/button relative flex h-8 w-9 shrink-0 cursor-pointer select-none items-center gap-2 overflow-hidden rounded-l-md text-sm outline-hidden ring-sidebar-ring transition-colors duration-200 hover:duration-0 active:scale-99 disabled:pointer-events-none disabled:opacity-50 [&>span:last-child]:truncate [&>svg]:size-5 [&>svg]:shrink-0'>
                <span className='absolute inset-0 flex items-center justify-center opacity-0 transition-opacity duration-200 group-hover/item:opacity-100 group-hover/item:duration-0'>
                  <ChevronRightIcon
                    size={20}
                    className={cn({
                      'rotate-90': isOpen,
                    })}
                  />
                </span>

                <span className='absolute inset-0 flex items-center justify-center opacity-100 transition-opacity duration-200 group-hover/item:opacity-0 group-hover/item:duration-0 [&>svg]:size-5 [&>svg]:shrink-0'>
                  {typeof icon === 'function' ? icon(isOpen) : icon}
                </span>
              </button>
            </CollapsibleTrigger>

            <Link
              to={href}
              className={cn(
                'group/button relative flex h-8 w-full cursor-pointer select-none items-center gap-2 overflow-hidden truncate rounded-l-md pr-2 text-sm outline-hidden ring-sidebar-ring transition-colors duration-200 hover:duration-0 active:scale-99 disabled:pointer-events-none disabled:opacity-50 [&>span:last-child]:truncate [&>svg]:size-5 [&>svg]:shrink-0',
              )}>
              <span>{children}</span>
            </Link>
          </div>

          {collapsable && (
            <CollapsibleContent>
              <NestedSidebarItemGroup>{collapsable}</NestedSidebarItemGroup>
            </CollapsibleContent>
          )}
        </div>
      </Collapsible>
    </li>
  ) : (
    <li
      data-slot='sidebar-menu-item'
      data-sidebar='menu-item'
      className='group/menu-item relative'>
      <Link
        to={href}
        className={cn(
          'group/button relative flex h-8 w-full cursor-pointer select-none flex-row items-center overflow-hidden truncate rounded-md rounded-l-md pr-2 text-muted-foreground text-sm outline-hidden ring-sidebar-ring transition-colors duration-200 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground hover:duration-0 active:scale-99 disabled:pointer-events-none disabled:opacity-50 [&>span:last-child]:truncate [&>svg]:size-5 [&>svg]:shrink-0',
          {
            'bg-sidebar-accent': isActive,
            'text-sidebar-accent-foreground': hasActiveChild,
          },
        )}>
        {icon && (
          <span className='flex h-8 w-9 items-center justify-center [&>svg]:size-5 [&>svg]:shrink-0'>
            {typeof icon === 'function' ? icon(false) : icon}
          </span>
        )}
        <span>{children}</span>
      </Link>
    </li>
  );
};
