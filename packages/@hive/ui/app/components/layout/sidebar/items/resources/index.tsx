import { parseApiResponse } from '@hive/api/response';
import { Selector } from '@hive/sdk/selector';
import type { FunctionComponent } from 'react';
import { useLocation } from 'react-router';
import useSWR from 'swr';
import { NamespaceIcon, NamespaceIconOpen } from '@/components/icon';
import { DatabaseItem } from '@/components/layout/sidebar/items/resources/database';
import { NamespaceItem } from '@/components/layout/sidebar/items/resources/namespace';
import { SidebarItem } from '@/components/layout/sidebar/menu';
import type { DatabaseMetadata } from '@hive/sdk/database';
import type { NamespaceMetadata } from '@hive/sdk/namespace';

export const Resources: FunctionComponent<{
  scope: Selector | null;
}> = ({ scope }) => {
  const location = useLocation();

  const { data: resources } = useSWR(
    scope ? `/api/resources/${scope.key}/resources` : '/api/resources',
    () =>
      fetch(scope ? `/api/v1/resources/${scope.key}/resources` : '/api/v1/resources')
        .then((res) =>
          parseApiResponse<{
            resources: Array<DatabaseMetadata | NamespaceMetadata>;
          }>(res),
        )
        .then(({ resources }) => resources.map(({ key }) => new Selector(key))),
  );

  return (
    <SidebarItem
      href='/resources'
      defaultOpen={location.pathname.startsWith('/resources')}
      icon={(open) =>
        open ? (
          <NamespaceIconOpen
            size={20}
            fill={location.pathname.startsWith('/resources')}
          />
        ) : (
          <NamespaceIcon
            size={20}
            fill={location.pathname.startsWith('/resources')}
          />
        )
      }
      collapsable={
        resources
          ? resources.map((resource) =>
              resource.type === 'namespace' ? (
                <NamespaceItem
                  key={resource.key}
                  resource={resource as Selector<'namespace'>}
                />
              ) : resource.type === 'database' ? (
                <DatabaseItem
                  key={resource.key}
                  resource={resource as Selector<'database'>}
                />
              ) : null,
            )
          : null
      }>
      Resources
    </SidebarItem>
  );
};
