import type { FC } from 'hono/jsx';

export interface Breadcrumb {
  label: string;
  href: string;
}

export const BreadcrumbItem: FC<Breadcrumb> = ({ label, href }) => (
  <a
    class='-mx-2 rounded-md px-2 py-1 text-neutral-900 text-sm transition-colors duration-300 hover:bg-neutral-200/50 hover:duration-0 dark:text-neutral-100 dark:hover:bg-neutral-800'
    href={href}>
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
              href={crumb.href}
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
