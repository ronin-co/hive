import clsx from 'clsx';
import type { Child, FC } from 'hono/jsx';

interface SidebarItem {
  label: string;
  href: string;
  icon: Child;
}

const ITEMS: Array<SidebarItem> = [
  {
    label: 'Overview',
    href: '/',
    icon: (
      <svg
        aria-hidden='true'
        xmlns='http://www.w3.org/2000/svg'
        width='16'
        height='16'
        viewBox='0 0 24 24'
        fill='none'>
        <path
          d='M22 17V11.845C22 10.433 22 9.72701 21.8204 9.07517C21.6613 8.49771 21.3998 7.95353 21.0483 7.46857C20.6514 6.92115 20.1001 6.48011 18.9976 5.59805L16.9976 3.99805C15.214 2.57118 14.3222 1.85774 13.3332 1.58413C12.4608 1.34279 11.5392 1.34279 10.6668 1.58413C9.67783 1.85774 8.78603 2.57118 7.00244 3.99805L5.00244 5.59805C3.89986 6.48011 3.34857 6.92115 2.95174 7.46857C2.6002 7.95353 2.33865 8.49771 2.17957 9.07517C2 9.72701 2 10.433 2 11.845V17C2 19.7614 4.23858 22 7 22C8.10457 22 9 21.1046 9 20V15.9999C9 14.3431 10.3431 12.9999 12 12.9999C13.6569 12.9999 15 14.3431 15 15.9999V20C15 21.1046 15.8954 22 17 22C19.7614 22 22 19.7614 22 17Z'
          stroke='currentColor'
          stroke-width='2'
          stroke-linecap='round'
          stroke-linejoin='round'
        />
      </svg>
    ),
  },
  {
    label: 'Server',
    href: '/server',
    icon: (
      <svg
        aria-hidden='true'
        xmlns='http://www.w3.org/2000/svg'
        width='16'
        height='16'
        viewBox='0 0 24 24'
        fill='none'>
        <path
          d='M6 8L2 12L6 16M18 8L22 12L18 16M14 3L10 21'
          stroke='currentColor'
          stroke-width='2'
          stroke-linecap='round'
          stroke-linejoin='round'
        />
      </svg>
    ),
  },
  {
    label: 'Storage',
    href: '/storage',
    icon: (
      <svg
        aria-hidden='true'
        xmlns='http://www.w3.org/2000/svg'
        width='16'
        height='16'
        viewBox='0 0 24 24'
        fill='none'>
        <path
          d='M8 8H16M16 21.5V16.2C16 15.0799 16 14.5198 15.782 14.092C15.5903 13.7157 15.2843 13.4097 14.908 13.218C14.4802 13 13.9201 13 12.8 13H11.2C10.0799 13 9.51984 13 9.09202 13.218C8.71569 13.4097 8.40973 13.7157 8.21799 14.092C8 14.5198 8 15.0799 8 16.2V21.5M14.349 2H8.4C6.15979 2 5.03968 2 4.18404 2.43597C3.43139 2.81947 2.81947 3.43139 2.43597 4.18404C2 5.03968 2 6.15979 2 8.4V15.6C2 17.8402 2 18.9603 2.43597 19.816C2.81947 20.5686 3.43139 21.1805 4.18404 21.564C5.03968 22 6.15979 22 8.4 22H15.6C17.8402 22 18.9603 22 19.816 21.564C20.5686 21.1805 21.1805 20.5686 21.564 19.816C22 18.9603 22 17.8402 22 15.6V9.65097C22 8.6726 22 8.18342 21.8895 7.72307C21.7915 7.31493 21.6299 6.92475 21.4106 6.56686C21.1632 6.16319 20.8173 5.81729 20.1255 5.12549L18.8745 3.87452C18.1827 3.18271 17.8368 2.83681 17.4331 2.58944C17.0753 2.37012 16.6851 2.20851 16.2769 2.11052C15.8166 2 15.3274 2 14.349 2Z'
          stroke='currentColor'
          stroke-width='2'
          stroke-linecap='round'
        />
      </svg>
    ),
  },
  {
    label: 'Resources',
    href: '/resources',
    icon: (
      <svg
        aria-hidden='true'
        xmlns='http://www.w3.org/2000/svg'
        width='16'
        height='16'
        viewBox='0 0 24 24'
        fill='none'>
        <path
          d='M21 12C21 13.6569 16.9706 15 12 15C7.02944 15 3 13.6569 3 12M21 5C21 6.65685 16.9706 8 12 8C7.02944 8 3 6.65685 3 5M21 5C21 3.34315 16.9706 2 12 2C7.02944 2 3 3.34315 3 5M21 5V19C21 20.6569 16.9706 22 12 22C7.02944 22 3 20.6569 3 19V5'
          stroke='currentColor'
          stroke-width='2'
          stroke-linecap='round'
          stroke-linejoin='round'
        />
      </svg>
    ),
  },
];

export const SidebarItem: FC<SidebarItem & { active: boolean }> = ({
  label,
  href,
  icon,
  active,
}) => (
  <a
    class={clsx(
      'flex flex-row items-center gap-2 rounded-lg border px-3 py-1.5 text-sm transition duration-300 hover:duration-0',
      {
        'border-transparent hover:bg-neutral-200 hover:text-neutral-900 dark:text-neutral-500 dark:hover:bg-neutral-800 dark:hover:text-neutral-100':
          !active,
        'border-neutral-200 bg-white text-neutral-900 shadow-xs dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100 dark:shadow-xs':
          active,
      },
    )}
    href={href}>
    {icon}
    {label}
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
      {ITEMS.map((item) => (
        <SidebarItem
          key={item.href}
          active={
            item.href === '/' ? url.pathname === '/' : url.pathname.startsWith(item.href)
          }
          {...item}
        />
      ))}
    </div>
  </div>
);
