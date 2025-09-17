import { parseApiResponse } from '@hive/api/response';
import type { DatabaseMetadata } from '@hive/sdk/database';
import type { NamespaceMetadata } from '@hive/sdk/namespace';
import { Selector } from '@hive/sdk/selector';
import { type FunctionComponent, useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import useSWR from 'swr';
import { NamespaceIcon, NamespaceIconOpen } from '@/components/icon';
import { DatabaseItem } from '@/components/layout/sidebar/items/resources/database';
import { SidebarItem as Item } from '@/components/layout/sidebar/menu';

export const NamespaceItem: FunctionComponent<{
  resource: Selector<'namespace' | 'database'>;
}> = ({ resource }) => {
  const location = useLocation();

  const [databases, setDatabases] = useState<Array<Selector<'database'>>>([]);
  const [namespaces, setNamespaces] = useState<Array<Selector<'namespace'>>>([]);

  const { data } = useSWR(`/api/resources/${resource.key}/resources`, () =>
    fetch(`/api/v1/resources/${resource.key}/resources`).then((res) =>
      parseApiResponse<{
        resource: Selector<'namespace'>['key'];
        resources: Array<DatabaseMetadata | NamespaceMetadata>;
      }>(res),
    ),
  );

  useEffect(() => {
    if (data) {
      const namespaces = new Array<Selector<'namespace'>>();
      const databases = new Array<Selector<'database'>>();

      for (const { key } of data.resources) {
        const selector = new Selector(key);

        if (selector.type === 'namespace') {
          namespaces.push(selector as Selector<'namespace'>);
        } else if (selector.type === 'database') {
          databases.push(selector as Selector<'database'>);
        }
      }

      setDatabases(databases);
      setNamespaces(namespaces);
    }
  }, [data]);

  return (
    <Item
      href={`/resources/${resource.key}`}
      defaultOpen={location.pathname.startsWith(`/resources/${resource.key}`)}
      icon={(open) =>
        open ? (
          <NamespaceIconOpen
            size={20}
            fill={location.pathname.startsWith(`/resources/${resource.key}`)}
          />
        ) : (
          <NamespaceIcon
            size={20}
            fill={location.pathname.startsWith(`/resources/${resource.key}`)}
          />
        )
      }
      collapsable={
        <>
          {namespaces.map((ns) => (
            <NamespaceItem
              key={ns.key}
              resource={ns}
            />
          ))}

          {databases.map((db) => (
            <DatabaseItem
              key={db.key}
              resource={db}
            />
          ))}
        </>
      }>
      <span>{resource.id}</span>
    </Item>
  );
};
