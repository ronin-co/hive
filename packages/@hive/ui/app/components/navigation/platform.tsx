import { ShieldIcon } from 'lucide-react';
import type { FunctionComponent, ReactNode } from 'react';
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/sidebar';
import { HomeIcon, StorageIcon } from '../icon';

export interface PlatformNavItem {
  name: string;
  url: string;
  icon: ReactNode;
}

const ITEMS: Array<PlatformNavItem> = [
  {
    name: 'Overview',
    url: '/',
    icon: <HomeIcon />,
  },
  {
    name: 'Storage',
    url: '/storage',
    icon: <StorageIcon />,
  },
  {
    name: 'Auth',
    url: '/auth',
    icon: <ShieldIcon />,
  },
];

export const PlatformNav: FunctionComponent = () => {
  return (
    <SidebarGroup>
      <SidebarGroupLabel>Platform</SidebarGroupLabel>

      <SidebarMenu>
        {ITEMS.map((item) => (
          <SidebarMenuItem key={item.name}>
            <SidebarMenuButton asChild>
              <a href={item.url}>
                {item.icon}
                <span>{item.name}</span>
              </a>
            </SidebarMenuButton>
          </SidebarMenuItem>
        ))}
      </SidebarMenu>
    </SidebarGroup>
  );
};
