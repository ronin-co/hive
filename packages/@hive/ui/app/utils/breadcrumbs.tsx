import type { Selector } from '@hive/sdk/selector';
import type { Breadcrumb } from '@/components/breadcrumbs';
import { ResourceIcon } from '@/components/icon';

export const getResourceBreadcrumbs = (resource: Selector) => {
  let current: Selector | null = resource;
  const chain = Array<Breadcrumb>();

  while (current) {
    chain.push({
      label: (
        <>
          <ResourceIcon
            type={current.type}
            fill
          />{' '}
          {current.id}
        </>
      ),
      href: `/resources/${current.key}`,
    });

    current = current.parent;
  }

  chain.reverse();

  return [{ label: 'Resources', href: '/resources' }, ...chain];
};
