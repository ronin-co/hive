import type { Selector } from '@hive/sdk/selector';
import type { FunctionComponent } from 'react';
import { Auth } from '@/components/layout/sidebar/items/auth';
import { Metrics } from '@/components/layout/sidebar/items/metrics';
import { Overview } from '@/components/layout/sidebar/items/overview';
import { Resources } from '@/components/layout/sidebar/items/resources';
import { SidebarItemGroup } from '@/components/layout/sidebar/menu';

export const SidebarBody: FunctionComponent<{
  scope: Selector | null;
}> = ({ scope }) => {
  return (
    <div className='flex flex-1 flex-col gap-2'>
      <SidebarItemGroup label='Platform'>
        <Overview />
        <Resources scope={scope} />
        <Metrics />
        <Auth />
      </SidebarItemGroup>
    </div>
  );
};
