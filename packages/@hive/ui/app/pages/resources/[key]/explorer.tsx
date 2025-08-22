import type { Selector } from '@hive/sdk/selector';
import type { FunctionComponent } from 'react';
import { PageTitle } from '@/components/layout/page';
import { getResourceBreadcrumbs } from '@/utils/breadcrumbs';
import { RESOURCE_SINGULAR } from '@/utils/resource';

export const Explorer: FunctionComponent<{
  resource: Selector;
}> = ({ resource }) => {
  const breadcrumbs = getResourceBreadcrumbs(resource);

  return (
    <PageTitle
      breadcrumbs={breadcrumbs}
      hint={`${RESOURCE_SINGULAR.get(resource.type)} Explorer`}
      title={resource.id}
    />
  );
};
