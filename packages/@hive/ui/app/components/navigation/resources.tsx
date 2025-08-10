import type { ResourceType } from '@hive/sdk/selector';
import { Selector } from '@hive/sdk/selector';
import { ChevronRight } from 'lucide-react';
import type { FunctionComponent } from 'react';
import { Link } from 'react-router';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/collapsible';
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from '@/components/sidebar';
import {
  BranchIcon,
  ConsoleIcon,
  DatabaseIcon,
  NamespaceIcon,
  OverviewIcon,
  SchemaIcon,
  SnapshotIcon,
} from '../icon';

const namespaces: Array<Selector<'namespace'>> = [
  new Selector({
    type: 'namespace',
    id: 'users',
  }),
  new Selector({
    type: 'namespace',
    id: 'connections',
  }),
];

const databases: Array<Selector<'database'>> = [
  new Selector({
    type: 'database',
    id: 'auth',
  }),
  new Selector({
    type: 'database',
    id: 'kv',
  }),
];

export const ResourceNavItem: FunctionComponent<{
  type: ResourceType;
  resource: Selector<'namespace' | 'database' | 'snapshot' | 'branch'>;
}> = ({ type, resource }) => {
  return (
    <SidebarMenuItem>
      <SidebarMenuButton tooltip={resource.id}>
        {type === 'namespace' && <NamespaceIcon />}
        {type === 'database' && <DatabaseIcon />}
        {type === 'snapshot' && <SnapshotIcon />}
        {type === 'branch' && <BranchIcon />}
        <span>{resource.id}</span>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
};

export const ResourcesNav: FunctionComponent = () => {
  return (
    <>
      <SidebarGroup>
        <SidebarGroupLabel>Namespaces</SidebarGroupLabel>

        <SidebarMenu>
          {namespaces.map((item) => (
            <Collapsible
              key={item.key}
              asChild
              //  defaultOpen={item.isActive}
              className='group/collapsible'>
              <SidebarMenuItem>
                <CollapsibleTrigger asChild>
                  <SidebarMenuButton tooltip={item.key}>
                    <NamespaceIcon />
                    <span>{item.id}</span>
                    <ChevronRight className='ml-auto transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90' />
                  </SidebarMenuButton>
                </CollapsibleTrigger>

                <CollapsibleContent>
                  <SidebarMenuSub>
                    <SidebarMenuSubItem key={item.key}>
                      <SidebarMenuSubButton asChild>
                        <Link to={`/resources/${item.key}`}>
                          <OverviewIcon />
                          Overview
                        </Link>
                      </SidebarMenuSubButton>
                    </SidebarMenuSubItem>

                    {new Array<Selector<'namespace'>>().map((item) => (
                      <SidebarMenuSubItem key={item.key}>
                        <SidebarMenuSubButton asChild>
                          <Link to={`/resources/${item.key}`}>
                            <span>{item.id}</span>
                          </Link>
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                    ))}
                  </SidebarMenuSub>
                </CollapsibleContent>
              </SidebarMenuItem>
            </Collapsible>
          ))}
        </SidebarMenu>
      </SidebarGroup>

      <SidebarGroup>
        <SidebarGroupLabel>Databases</SidebarGroupLabel>

        <SidebarMenu>
          {databases.map((item) => (
            <Collapsible
              key={item.key}
              asChild
              //  defaultOpen={item.isActive}
              className='group/collapsible'>
              <SidebarMenuItem>
                <CollapsibleTrigger asChild>
                  <SidebarMenuButton tooltip={item.key}>
                    <DatabaseIcon />
                    <span>{item.id}</span>
                    <ChevronRight className='ml-auto transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90' />
                  </SidebarMenuButton>
                </CollapsibleTrigger>

                <CollapsibleContent>
                  <SidebarMenuSub>
                    <SidebarMenuSubItem>
                      <SidebarMenuSubButton asChild>
                        <Link to={`/resources/${item.key}`}>
                          <OverviewIcon />
                          Overview
                        </Link>
                      </SidebarMenuSubButton>
                    </SidebarMenuSubItem>

                    <SidebarMenuSubItem>
                      <SidebarMenuSubButton asChild>
                        <Link to={`/resources/${item.key}/explore`}>
                          <SchemaIcon />
                          Explorer
                        </Link>
                      </SidebarMenuSubButton>
                    </SidebarMenuSubItem>

                    <SidebarMenuSubItem>
                      <SidebarMenuSubButton asChild>
                        <Link to={`/resources/${item.key}/console`}>
                          <ConsoleIcon />
                          Console
                        </Link>
                      </SidebarMenuSubButton>
                    </SidebarMenuSubItem>

                    {new Array<Selector<'database'>>().map((item) => (
                      <SidebarMenuSubItem key={item.key}>
                        <SidebarMenuSubButton asChild>
                          <Link to={`/resources/${item.key}`}>
                            <span>{item.id}</span>
                          </Link>
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                    ))}
                  </SidebarMenuSub>
                </CollapsibleContent>
              </SidebarMenuItem>
            </Collapsible>
          ))}
        </SidebarMenu>
      </SidebarGroup>
    </>
  );
};
