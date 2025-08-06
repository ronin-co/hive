import clsx from 'clsx';
import type { Child, FC } from 'hono/jsx';

export interface Breadcrumb {
  label: Child;
  href?: string | null | undefined;
}

export const BreadcrumbItem: FC<Breadcrumb> = ({ label, href }) => (
  <a
    class={clsx(
      '-mx-2 truncate rounded-md px-2 py-1 text-neutral-900 text-sm dark:text-neutral-100',
      {
        'cursor-default': !href,
        'cursor-pointer transition-colors duration-300 hover:bg-neutral-100 hover:duration-0 dark:hover:bg-neutral-800':
          href,
      },
    )}
    href={href ?? undefined}>
    {label}
  </a>
);

export const Breadcrumbs: FC<{ breadcrumbs: Array<Breadcrumb> }> = ({ breadcrumbs }) => {
  const crumbs: Array<Breadcrumb | null> =
    breadcrumbs.length > 3
      ? [breadcrumbs[0]!, null, breadcrumbs.at(-2)!, breadcrumbs.at(-1)!]
      : breadcrumbs;

  return (
    <div class='flex flex-row items-center gap-3'>
      {crumbs.map((crumb, index) => (
        <>
          {crumb ? (
            <BreadcrumbItem
              key={crumb.href}
              label={crumb.label}
              href={
                crumbs.length === 1 || index === crumbs.length - 1 ? null : crumb.href
              }
            />
          ) : (
            <span
              // biome-ignore lint/suspicious/noArrayIndexKey: Required here.
              key={index}
              class='text-neutral-400 text-sm dark:text-neutral-500'>
              ...
            </span>
          )}

          {index !== breadcrumbs.length - 1 && (
            <span class='select-none text-neutral-300 text-sm dark:text-neutral-500'>
              /
            </span>
          )}
        </>
      ))}
    </div>
  );
};
