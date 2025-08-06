import clsx from 'clsx';
import type { Child, FC } from 'hono/jsx';

export const Row: FC<{
  children: Child;
  hover?: boolean;
  className?: string;
  class?: string;
}> = ({ children, hover = true, className, class: cleanClass }) => (
  <tr
    class={clsx(
      'transition-colors transition-colors duration-300 hover:duration-0',
      {
        'hover:bg-neutral-50 dark:hover:bg-neutral-900': hover,
      },
      className,
      cleanClass,
    )}>
    {children}
  </tr>
);

export const Cell: FC<{
  children: Child;
  className?: string;
  class?: string;
  compact?: boolean;
  border?: boolean;
}> = ({ children, className, class: cleanClass, compact = false, border = true }) => (
  <td
    class={clsx(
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

export const List: FC<{
  header?: Array<Child>;
  children?: Child;
  className?: string;
  class?: string;
  compact?: boolean;
}> = ({ header, children, className, compact = false, class: cleanClass }) => (
  <table
    class={clsx(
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
              class='sticky top-0 z-10 border-neutral-200 border-b bg-white py-2 pr-3 pl-2 text-left font-medium text-neutral-900 text-sm dark:border-neutral-800 dark:bg-black dark:text-neutral-100'>
              {child}
            </th>
          ))}
        </Row>
      </thead>
    )}

    <tbody>{children}</tbody>
  </table>
);
