import type { Selector } from '@hive/sdk/selector';
import type { FunctionComponent } from 'react';
import { useLocation } from 'react-router';
import { DatabaseIcon } from '@/components/icon';
import { SidebarItem as Item } from '@/components/layout/sidebar/menu';

export const DatabaseItem: FunctionComponent<{
  resource: Selector<'namespace' | 'database'>;
}> = ({ resource }) => {
  const location = useLocation();

  return (
    <Item
      href={`/resources/${resource.key}`}
      icon={
        <DatabaseIcon
          size={20}
          fill={location.pathname.startsWith(`/resources/${resource.key}`)}
        />
      }>
      <span>{resource.id}</span>
    </Item>
  );
};
