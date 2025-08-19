import type { FunctionComponent } from 'react';
import { useLocation } from 'react-router';
import { HomeIcon } from '@/components/icon';
import { SidebarItem } from '@/components/layout/sidebar/menu';

export const Overview: FunctionComponent = () => {
  const location = useLocation();

  return (
    <SidebarItem
      href='/'
      icon={<HomeIcon fill={location.pathname === '/'} />}>
      Overview
    </SidebarItem>
  );
};
