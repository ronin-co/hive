import { Button } from '@/lib/ui/button';
import { Link } from '@/lib/ui/link';
import type { Selector } from '@sqlite-engine/sdk';
import clsx from 'clsx';
import type { FC } from 'hono/jsx';

export const Table: FC<{
  resources: Array<Selector>;
}> = ({ resources }) => (
  <div class='relative'>
    <table class='min-w-full border-separate border-spacing-0'>
      <thead>
        <tr>
          <th
            scope='col'
            class='sticky top-0 z-10 border-neutral-200 border-b-2 bg-white py-2 pr-3 pl-2 text-left font-medium text-neutral-900 text-sm dark:border-neutral-800 dark:bg-black dark:text-neutral-100'>
            ID
          </th>

          <th
            scope='col'
            class='sticky top-0 z-10 border-neutral-200 border-b-2 bg-white py-2 pr-3 pl-2 text-left font-medium text-neutral-900 text-sm dark:border-neutral-800 dark:bg-black dark:text-neutral-100'>
            Type
          </th>

          <th
            scope='col'
            class='sticky top-0 z-10 border-neutral-200 border-b-2 bg-white py-2 pr-3 pl-2 text-left font-medium text-neutral-900 text-sm dark:border-neutral-800 dark:bg-black dark:text-neutral-100'>
            Parent
          </th>

          <th
            scope='col'
            class='sticky top-0 z-10 border-neutral-200 border-b-2 bg-white dark:border-neutral-800 dark:bg-black'
          />
        </tr>
      </thead>

      <tbody>
        {resources.map(({ key, id, type, parent }, index) => (
          <tr
            key={key}
            class='transition-colors transition-colors duration-300 hover:bg-neutral-50 hover:duration-0 dark:hover:bg-neutral-900'>
            <td
              class={clsx(
                'px-2 py-2 font-medium text-neutral-900 text-sm dark:text-neutral-100',
                {
                  'border-neutral-200 border-b dark:border-neutral-800':
                    index !== resources.length - 1,
                },
              )}>
              <Link href={`/resources/${key}`}>{id}</Link>
            </td>

            <td
              class={clsx('px-2 py-2 text-neutral-400 text-sm dark:text-neutral-500', {
                'border-neutral-200 border-b dark:border-neutral-800':
                  index !== resources.length - 1,
              })}>
              {type.replace(type.charAt(0), type.charAt(0).toUpperCase())}
            </td>

            <td
              class={clsx('px-2 py-2 text-neutral-400 text-sm dark:text-neutral-500', {
                'border-neutral-200 border-b dark:border-neutral-800':
                  index !== resources.length - 1,
              })}>
              {parent ? (
                <Link href={`/resources/${parent.key}`}>{parent.id}</Link>
              ) : (
                'None'
              )}
            </td>

            <td
              class={clsx(
                'flex flex-row items-center justify-end gap-2 px-2 py-2 text-neutral-400 text-sm dark:text-neutral-500',
                {
                  'border-neutral-200 border-b dark:border-neutral-800':
                    index !== resources.length - 1,
                },
              )}>
              <Button
                href={`/resources/${key}`}
                icon={
                  <svg
                    aria-hidden='true'
                    xmlns='http://www.w3.org/2000/svg'
                    width='16'
                    height='16'
                    viewBox='0 0 24 24'
                    class='py-px'
                    fill='none'>
                    <path
                      d='M11.5 7C12.875 7 14 5.875 14 4.5C14 3.125 12.875 2 11.5 2C10.125 2 9 3.125 9 4.5C9 5.875 10.125 7 11.5 7Z'
                      fill='currentColor'
                    />
                    <path
                      d='M11.5 9.5C10.125 9.5 9 10.625 9 12C9 13.375 10.125 14.5 11.5 14.5C12.875 14.5 14 13.375 14 12C14 10.625 12.875 9.5 11.5 9.5Z'
                      fill='currentColor'
                    />
                    <path
                      d='M9 19.5C9 18.125 10.125 17 11.5 17C12.875 17 14 18.125 14 19.5C14 20.875 12.875 22 11.5 22C10.125 22 9 20.875 9 19.5Z'
                      fill='currentColor'
                    />
                  </svg>
                }
              />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);
