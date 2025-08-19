import type { FunctionComponent } from 'react';
import { useLocation } from 'react-router';
import { MetricsIcon } from '@/components/icon';
import { SidebarItem } from '@/components/layout/sidebar/menu';

export const Metrics: FunctionComponent = () => {
  const location = useLocation();

  return (
    <SidebarItem
      href='/metrics'
      icon={<MetricsIcon fill={location.pathname === '/metrics'} />}>
      Metrics
    </SidebarItem>
  );
};
