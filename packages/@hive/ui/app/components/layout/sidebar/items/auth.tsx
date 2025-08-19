import type { FunctionComponent } from 'react';
import { useLocation } from 'react-router';
import { AuthIcon } from '@/components/icon';
import { SidebarItem } from '@/components/layout/sidebar/menu';

export const Auth: FunctionComponent = () => {
  const location = useLocation();

  return (
    <SidebarItem
      href='/auth'
      icon={<AuthIcon fill={location.pathname === '/auth'} />}>
      Auth
    </SidebarItem>
  );
};
