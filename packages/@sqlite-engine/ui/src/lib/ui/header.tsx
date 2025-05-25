import { type Breadcrumb, Breadcrumbs } from '@/lib/ui/breadcrumbs';
import clsx from 'clsx';
import type { Child, FC } from 'hono/jsx';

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
        class={clsx('border-gray-200 border-b px-6', {
          'py-4': !menu || menu.length === 0,
          'py-0 pt-4': menu && menu.length > 0,
        })}>
        <Breadcrumbs breadcrumbs={breadcrumbs} />

        {menu && (
          <div class='mt-3 flex flex-row gap-4'>
            {menu.map((item) => (
              <a
                key={item.href}
                class={clsx(
                  'flex flex-row items-center gap-1.5 border-b-2 pt-1 pb-2 text-sm',
                  {
                    'border-transparent text-gray-500 hover:text-gray-900':
                      item.href !== url.pathname,
                    'border-gray-900 text-gray-900': item.href === url.pathname,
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

      {bar && <div class='border-gray-200 border-b px-6 py-2'>{bar}</div>}
    </>
  );
};
