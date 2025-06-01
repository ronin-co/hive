import { AuthIcon, DatabaseIcon, HomeIcon } from '@/lib/ui/icon';
import clsx from 'clsx';
import type { Child, FC } from 'hono/jsx';

interface SidebarItem {
  children: Child;
  href: string;
  icon: Child;
  active: boolean;
}

export const SidebarItem: FC<{
  children?: Child;
  href: string;
  icon?: Child;
  active: boolean;
}> = ({ children, href, icon, active }) => (
  <a
    href={href}
    class={clsx(
      'inline-block rounded-[8px] p-px transition duration-300 hover:duration-0',
      {
        'bg-gradient-to-b from-neutral-200 to-neutral-300 hover:brightness-95 active:brightness-90 dark:from-neutral-600 dark:from-neutral-900 dark:to-neutral-900 dark:to-neutral-900 dark:text-neutral-100 dark:active:brightness-80 dark:hover:brightness-160':
          active,
        'bg-transparent text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 hover:brightness-95 active:brightness-90 dark:hover:bg-neutral-800 dark:hover:text-neutral-100':
          !active,
      },
    )}>
    <span
      class={clsx('block rounded-[7px] p-px', {
        'bg-gradient-to-b from-neutral-50 to-neutral-100 shadow shadow-neutral-900/10 dark:from-neutral-600 dark:to-neutral-800':
          active,
        'bg-transparent': !active,
      })}>
      <span
        class={clsx(
          'flex flex-row items-center gap-2.5 rounded-[6px] bg-neutral-100 px-2.5 py-1.5 text-sm',
          {
            'bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300':
              active,
            'bg-transparent': !active,
          },
        )}>
        {icon} {children}
      </span>
    </span>
  </a>
);

export const Sidebar: FC<{ url: URL }> = ({ url }) => {
  const active = (href: string) =>
    href === '/' ? url.pathname === '/' : url.pathname.startsWith(href);

  const ITEMS: Array<SidebarItem> = [
    {
      children: 'Overview',
      href: '/',
      active: active('/'),
      icon: <HomeIcon fill={active('/')} />,
    },
    {
      children: 'Resources',
      href: '/resources',
      active: active('/resources'),
      icon: <DatabaseIcon fill={active('/resources')} />,
    },
    // {
    //   children: 'Storage',
    //   href: '/storage',
    //   active: active('/storage'),
    //   icon: <StorageIcon fill={active('/storage')} />,
    // },
    {
      children: 'Auth',
      href: '/auth',
      active: active('/auth'),
      icon: <AuthIcon fill={active('/auth')} />,
    },
    // {
    //   children: 'Server',
    //   href: '/server',
    //   active: active('/server'),
    //   icon: <ServerIcon fill={active('/server')} />,
    // },
  ];

  return (
    <div class='flex h-full flex-col border-neutral-200 border-r bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-900'>
      <div class='border-neutral-200 border-b p-4 dark:border-neutral-800'>
        <a
          class='ml-2 font-medium text-neutral-900 text-xl dark:text-neutral-100'
          href='/'>
          Hive
        </a>
      </div>

      <div class='flex h-full flex-col gap-4 p-4'>
        <div class='flex flex-col gap-1'>
          {ITEMS.map(({ href, icon, children }) => (
            <SidebarItem
              key={href}
              href={href}
              icon={icon}
              active={
                href === '/' ? url.pathname === '/' : url.pathname.startsWith(href)
              }>
              {children}
            </SidebarItem>
          ))}
        </div>
      </div>
    </div>
  );
};
