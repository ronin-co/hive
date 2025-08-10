import type { FunctionComponent } from 'react';
import { Body } from '@/components/body';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/breadcrumbs';
import { HiveIcon } from '@/components/icon';
import type { Route } from '../+types/root';

export const meta = () => [
  { title: 'Overview ⋅ Hive' },
  { name: 'description', content: 'Overview your Hive instance.' },
];

const Page: FunctionComponent<Route.ComponentProps> = () => {
  return (
    <>
      <header className='flex h-16 shrink-0 items-center gap-2 transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12'>
        <div className='flex items-center gap-2 px-6'>
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem className='hidden md:block'>
                <BreadcrumbLink href='/'>
                  <HiveIcon />
                </BreadcrumbLink>
              </BreadcrumbItem>

              <BreadcrumbSeparator className='hidden md:block' />

              <BreadcrumbItem>
                <BreadcrumbPage>Overview</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </div>
      </header>

      <Body>
        <p>Hello, world!</p>
      </Body>
    </>
  );
};

export default Page;
