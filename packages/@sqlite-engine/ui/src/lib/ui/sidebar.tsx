import { DatabaseIcon, HomeIcon, ServerIcon, StorageIcon } from '@/lib/ui/icon';
import clsx from 'clsx';
import type { Child, FC } from 'hono/jsx';

interface SidebarItem {
  children: Child;
  href: string;
  icon: Child;
}

const ITEMS: Array<SidebarItem> = [
  {
    children: 'Overview',
    href: '/',
    icon: <HomeIcon />,
  },
  {
    children: 'Server',
    href: '/server',
    icon: <ServerIcon />,
  },
  {
    children: 'Storage',
    href: '/storage',
    icon: <StorageIcon />,
  },
  {
    children: 'Resources',
    href: '/resources',
    icon: <DatabaseIcon />,
  },
];

export const SidebarItem: FC<{
  children?: Child;
  href: string;
  icon?: Child;
  active?: boolean;
}> = ({ children, href, icon, active = false }) => (
  <a
    href={href}
    class={clsx(
      'inline-block rounded-[8px] p-px transition duration-300 hover:duration-0',
      {
        'bg-gradient-to-b from-neutral-100 to-neutral-300 hover:brightness-90 active:brightness-80 dark:from-neutral-600 dark:from-neutral-900 dark:to-neutral-900 dark:to-neutral-900 dark:text-neutral-100':
          active,
        'bg-transparent text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 hover:brightness-95 active:brightness-90 dark:hover:bg-neutral-800 dark:hover:text-neutral-100':
          !active,
      },
    )}>
    <span
      class={clsx('block rounded-[7px] p-px', {
        'bg-gradient-to-b from-neutral-50 to-neutral-100 shadow shadow-black/40 dark:from-neutral-600 dark:to-neutral-800':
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

export const Sidebar: FC<{ url: URL }> = ({ url }) => (
  <div class='flex h-full flex-col gap-4 border-neutral-200 border-r bg-neutral-100 p-4 dark:border-neutral-800 dark:bg-neutral-900'>
    <a
      class='px-2 font-medium text-neutral-900 text-xl dark:text-neutral-100'
      href='/'>
      sqlite-engine
    </a>

    <div class='flex flex-col gap-1'>
      {ITEMS.map(({ href, icon, children }) => (
        <SidebarItem
          key={href}
          href={href}
          icon={icon}
          active={href === '/' ? url.pathname === '/' : url.pathname.startsWith(href)}>
          {children}
        </SidebarItem>
      ))}
    </div>
  </div>
);
