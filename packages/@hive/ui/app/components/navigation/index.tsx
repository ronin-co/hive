import {
  BookOpen,
  Bot,
  Frame,
  Map as MapIcon,
  PieChart,
  Settings2,
  SquareTerminal,
} from 'lucide-react';
import type { FunctionComponent } from 'react';
import { DatabaseIcon } from '@/components/icon';
import { PlatformNav } from '@/components/navigation/platform';
import { ResourcesNav } from '@/components/navigation/resources';
import { SessionNav } from '@/components/navigation/session';
import { SpaceNav } from '@/components/navigation/space';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
} from '@/components/sidebar';

const _data = {
  navMain: [
    {
      title: 'Playground',
      url: '#',
      icon: SquareTerminal,
      isActive: true,
      items: [
        {
          title: 'History',
          url: '#',
        },
        {
          title: 'Starred',
          url: '#',
        },
        {
          title: 'Settings',
          url: '#',
        },
      ],
    },
    {
      title: 'Models',
      url: '#',
      icon: Bot,
      items: [
        {
          title: 'Genesis',
          url: '#',
        },
        {
          title: 'Explorer',
          url: '#',
        },
        {
          title: 'Quantum',
          url: '#',
        },
      ],
    },
    {
      title: 'Documentation',
      url: '#',
      icon: BookOpen,
      items: [
        {
          title: 'Introduction',
          url: '#',
        },
        {
          title: 'Get Started',
          url: '#',
        },
        {
          title: 'Tutorials',
          url: '#',
        },
        {
          title: 'Changelog',
          url: '#',
        },
      ],
    },
    {
      title: 'Settings',
      url: '#',
      icon: Settings2,
      items: [
        {
          title: 'General',
          url: '#',
        },
        {
          title: 'Team',
          url: '#',
        },
        {
          title: 'Billing',
          url: '#',
        },
        {
          title: 'Limits',
          url: '#',
        },
      ],
    },
  ],
  projects: [
    {
      name: 'Design Engineering',
      url: '#',
      icon: Frame,
    },
    {
      name: 'Sales & Marketing',
      url: '#',
      icon: PieChart,
    },
    {
      name: 'Travel',
      url: '#',
      icon: MapIcon,
    },
  ],
};

export const Navigation: FunctionComponent<React.ComponentProps<typeof Sidebar>> = ({
  ...props
}) => (
  <Sidebar
    collapsible='icon'
    {...props}>
    <SidebarHeader>
      <SpaceNav
        space={{
          name: 'Hive',
          logo: DatabaseIcon,
          plan: 'Free',
        }}
      />
    </SidebarHeader>
    <SidebarContent>
      <PlatformNav />
      <ResourcesNav />
    </SidebarContent>
    <SidebarFooter>
      <SessionNav />
    </SidebarFooter>
    <SidebarRail />
  </Sidebar>
);
