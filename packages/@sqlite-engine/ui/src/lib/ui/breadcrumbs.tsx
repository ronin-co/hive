import type { FC } from 'hono/jsx';

export interface Breadcrumb {
  label: string;
  href: string;
}

export const BreadcrumbItem: FC<Breadcrumb> = ({ label, href }) => {
  return (
    <a
      class='text-gray-900 text-sm'
      href={href}>
      {label}
    </a>
  );
};

export const Breadcrumbs: FC<{ breadcrumbs: Array<Breadcrumb> }> = ({ breadcrumbs }) => {
  const crumbs: Array<Breadcrumb | null> =
    breadcrumbs.length > 3
      ? [breadcrumbs[0]!, null, breadcrumbs.at(-2)!, breadcrumbs.at(-1)!]
      : breadcrumbs;

  return (
    <div class='flex flex-row gap-3'>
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
              class='text-gray-300 text-sm'>
              ...
            </span>
          )}

          {index !== breadcrumbs.length - 1 && (
            <span class='select-none text-gray-300 text-sm'>/</span>
          )}
        </>
      ))}
    </div>
  );
};
