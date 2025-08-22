import type { FunctionComponent } from 'react';
import { useLocation } from 'react-router';
import { AccessIcon } from '@/components/icon';
import { SidebarItem } from '@/components/layout/sidebar/menu';

export const Auth: FunctionComponent = () => {
  const location = useLocation();

  return (
    <SidebarItem
      href='/access'
      icon={<AccessIcon fill={location.pathname === '/access'} />}>
      Access
    </SidebarItem>
  );
};
