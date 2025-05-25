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
  return (
    <div class='flex flex-row gap-3'>
      {breadcrumbs.map(({ label, href }, index) => (
        <>
          <BreadcrumbItem
            key={href}
            label={label}
            href={href}
          />

          {index !== breadcrumbs.length - 1 && (
            <span class='select-none text-gray-300 text-sm'>/</span>
          )}
        </>
      ))}
    </div>
  );
};
