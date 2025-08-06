import clsx from 'clsx';
import type { Child, FC } from 'hono/jsx';
import { type Breadcrumb, Breadcrumbs } from '@/components/breadcrumbs';

export interface HeaderMenuItem {
  label: string;
  href: string;
  icon: Child;
}

export const Header: FC<{
  breadcrumbs: Array<Breadcrumb>;
  url: URL;
  menu?: Array<HeaderMenuItem>;
  bar?: Child;
}> = ({ breadcrumbs, url, menu, bar }) => {
  return (
    <>
      <div
        class={clsx('border-neutral-200 border-b px-6 dark:border-neutral-800', {
          'py-4': !menu || menu.length === 0,
          'py-0 pt-4': menu && menu.length > 0,
        })}>
        <Breadcrumbs breadcrumbs={breadcrumbs} />

        {menu && (
          <div class='mt-3 flex flex-row gap-5'>
            {menu.map((item) => (
              <a
                key={item.href}
                class={clsx(
                  'flex flex-row items-center gap-1.5 border-b-2 pt-1 pb-2 text-sm transition duration-300 hover:duration-0',
                  {
                    'border-transparent text-neutral-500 hover:text-neutral-900 dark:text-neutral-500 dark:hover:text-neutral-100':
                      item.href !== url.pathname,
                    'border-neutral-900 text-neutral-900 dark:border-neutral-100 dark:text-neutral-100':
                      item.href === url.pathname,
                  },
                )}
                href={item.href}>
                {item.icon}
                {item.label}
              </a>
            ))}
          </div>
        )}
      </div>

      {bar && (
        <div class='border-neutral-200 border-b px-6 py-2 dark:border-neutral-800'>
          {bar}
        </div>
      )}
    </>
  );
};
