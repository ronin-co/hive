import type { FunctionComponent } from 'react';
import { Auth } from '@/components/layout/sidebar/items/auth';
import { Metrics } from '@/components/layout/sidebar/items/metrics';
import { Overview } from '@/components/layout/sidebar/items/overview';
import { Resources } from '@/components/layout/sidebar/items/resources';
import { SidebarItemGroup } from '@/components/layout/sidebar/menu';

export const SidebarBody: FunctionComponent = () => {
  return (
    <div className='flex flex-1 flex-col gap-2'>
      <SidebarItemGroup label='Platform'>
        <Overview />
        <Resources />
        <Metrics />
        <Auth />
      </SidebarItemGroup>
    </div>
  );
};
