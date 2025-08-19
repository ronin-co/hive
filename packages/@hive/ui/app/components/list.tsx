import clsx from 'clsx';
import type { FunctionComponent, ReactNode } from 'react';

export const Row: FunctionComponent<{
  children: ReactNode;
  hover?: boolean;
  className?: string;
  class?: string;
}> = ({ children, hover = true, className, class: cleanClass }) => (
  <tr
    className={clsx(
      'transition-colors duration-300 hover:duration-0',
      {
        'hover:bg-neutral-50 dark:hover:bg-neutral-900': hover,
      },
      className,
      cleanClass,
    )}>
    {children}
  </tr>
);

export const Cell: FunctionComponent<{
  children: ReactNode;
  className?: string;
  class?: string;
  compact?: boolean;
  border?: boolean;
}> = ({ children, className, class: cleanClass, compact = false, border = true }) => (
  <td
    className={clsx(
      'text-neutral-500 text-sm',
      {
        'border-neutral-200 border-t dark:border-neutral-800': border,
      },
      {
        'px-2 py-2': compact,
        'px-3 py-3': !compact,
      },
      className,
      cleanClass,
    )}>
    {children}
  </td>
);

export const List: FunctionComponent<{
  header?: Array<ReactNode>;
  children?: ReactNode;
  className?: string;
  class?: string;
  compact?: boolean;
}> = ({ header, children, className, compact = false, class: cleanClass }) => (
  <table
    className={clsx(
      'min-w-full border-separate border-spacing-0',
      {
        '-mx-2': compact,
        '-mx-1.5': !compact,
      },
      className,
      cleanClass,
    )}>
    {header && (
      <thead>
        <Row>
          {header.map((child, index) => (
            <th
              // biome-ignore lint/suspicious/noArrayIndexKey: Negligible.
              key={index}
              scope='col'
              className='sticky top-0 z-10 border-neutral-200 border-b bg-background py-2 pr-3 pl-2 text-left font-medium text-neutral-900 text-sm dark:border-neutral-800 dark:bg-black dark:text-neutral-100'>
              {child}
            </th>
          ))}
        </Row>
      </thead>
    )}

    <tbody>{children}</tbody>
  </table>
);
