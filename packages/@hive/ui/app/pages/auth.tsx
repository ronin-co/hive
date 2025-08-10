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

export const meta = () => [
  { title: 'Auth ⋅ Hive' },
  {
    name: 'description',
    content: 'Manage authentication and authorization for the Hive instance.',
  },
];

const Page = () => {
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
                <BreadcrumbPage>Auth</BreadcrumbPage>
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
