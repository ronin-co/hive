import { parseApiResponse } from '@hive/api/response';
import { Selector } from '@hive/sdk/selector';
import type { FunctionComponent } from 'react';
import { useLocation } from 'react-router';
import useSWR from 'swr';
import { NamespaceIcon, NamespaceIconOpen } from '@/components/icon';
import { DatabaseItem } from '@/components/layout/sidebar/items/resources/database';
import { NamespaceItem } from '@/components/layout/sidebar/items/resources/namespace';
import { SidebarItem } from '@/components/layout/sidebar/menu';

export const Resources: FunctionComponent = () => {
  const location = useLocation();

  const { data: resources } = useSWR('/api/resources', () =>
    fetch('/api/v1/resources')
      .then(
        parseApiResponse<{
          resources: Array<Selector<'namespace' | 'database'>['key']>;
        }>,
      )
      .then(({ resources }) => resources.map((resource) => new Selector(resource))),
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
