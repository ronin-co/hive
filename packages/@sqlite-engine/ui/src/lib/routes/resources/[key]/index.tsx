import { factory } from '@/lib/factory';
import { auth } from '@/lib/middleware';
import { resource } from '@/lib/middleware/lib/resource';
import { Body } from '@/lib/ui/body';
import { Header } from '@/lib/ui/header';
import { Layout } from '@/lib/ui/layout';
import { Button } from '@/lib/ui/button';
import { Link } from '@/lib/ui/link';
import { Table } from '@/lib/ui/table';
import type { Selector } from '@sqlite-engine/sdk';
import type { Breadcrumb } from '@/lib/ui/breadcrumbs';

const FILES = [
  {
    name: 'db.sqlite',
    size: '2.4mb',
    icon: (
      <svg
        aria-hidden='true'
        xmlns='http://www.w3.org/2000/svg'
        width='18'
        height='18'
        viewBox='0 0 24 24'
        fill='none'>
        <path
          d='M21 12C21 13.6569 16.9706 15 12 15C7.02944 15 3 13.6569 3 12M21 5C21 6.65685 16.9706 8 12 8C7.02944 8 3 6.65685 3 5M21 5C21 3.34315 16.9706 2 12 2C7.02944 2 3 3.34315 3 5M21 5V19C21 20.6569 16.9706 22 12 22C7.02944 22 3 20.6569 3 19V5'
          stroke='currentColor'
          stroke-width='2'
          stroke-linecap='round'
          stroke-linejoin='round'
        />
      </svg>
    ),
  },
  {
    name: 'metadata.json',
    size: '4.5mb',
    icon: (
      <svg
        aria-hidden='true'
        xmlns='http://www.w3.org/2000/svg'
        width='18'
        height='18'
        viewBox='0 0 24 24'
        fill='none'>
        <path
          d='M9.00002 22H7.19993C6.07983 22 5.51978 22 5.09195 21.782C4.71563 21.5903 4.40967 21.2843 4.21792 20.908C3.99993 20.4802 3.99993 19.9201 3.99993 18.8V17.651C3.99993 16.6726 3.99993 16.1835 3.88941 15.7231C3.79142 15.3149 3.6298 14.9248 3.41048 14.5669C3.16311 14.1632 2.8172 13.8173 2.12538 13.1255L0.999878 12L2.12538 10.8745C2.8172 10.1827 3.16311 9.83682 3.41048 9.43315C3.6298 9.07526 3.79142 8.68508 3.88941 8.27693C3.99993 7.81657 3.99993 7.32739 3.99993 6.34901V5.19999C3.99993 4.07988 3.99993 3.51983 4.21792 3.09201C4.40967 2.71569 4.71563 2.40972 5.09195 2.21798C5.51978 1.99999 6.07984 1.99999 7.19997 1.99999C7.83583 2 8.44606 2 9.00002 2.00001M15 2.00001C15.5524 2 16.1632 1.99999 16.8 1.99999C17.9202 1.99999 18.4802 2 18.9081 2.21798C19.2844 2.40973 19.5903 2.71569 19.7821 3.09201C20.0001 3.51984 20.0001 4.07989 20.0001 5.20001V6.34901C20.0001 7.32738 20.0001 7.81657 20.1106 8.27693C20.2086 8.68508 20.3702 9.07526 20.5895 9.43315C20.8369 9.83682 21.1828 10.1827 21.8746 10.8745L23.0001 12L21.8746 13.1255C21.1828 13.8173 20.8369 14.1632 20.5895 14.5669C20.3702 14.9248 20.2086 15.3149 20.1106 15.7231C20.0001 16.1835 20.0001 16.6726 20.0001 17.651V18.8C20.0001 19.9201 20.0001 20.4802 19.7821 20.908C19.5903 21.2843 19.2844 21.5903 18.9081 21.782C18.4802 22 17.9202 22 16.8001 22H15M12.5 7C12.5 7.27614 12.2761 7.5 12 7.5C11.7239 7.5 11.5 7.27614 11.5 7M12.5 7C12.5 6.72386 12.2761 6.5 12 6.5C11.7239 6.5 11.5 6.72386 11.5 7M12.5 7H11.5M12.5 12C12.5 12.2761 12.2761 12.5 12 12.5C11.7239 12.5 11.5 12.2761 11.5 12M12.5 12C12.5 11.7239 12.2761 11.5 12 11.5C11.7239 11.5 11.5 11.7239 11.5 12M12.5 12H11.5M12.5 17C12.5 17.2761 12.2761 17.5 12 17.5C11.7239 17.5 11.5 17.2761 11.5 17M12.5 17C12.5 16.7239 12.2761 16.5 12 16.5C11.7239 16.5 11.5 16.7239 11.5 17M12.5 17H11.5'
          stroke='currentColor'
          stroke-width='2'
          stroke-linecap='round'
          stroke-linejoin='round'
        />
      </svg>
    ),
  },
];

export const GetResourceDetails = factory.createHandlers(
  resource(),

  (c, next) => auth({ resource: c.get('resource')! })(c, next),

  async (c) => {
    const resource = c.get('resource')!;

    const breadcrumbs = new Array<Breadcrumb>();

    let current: Selector | null = resource;
    while (current) {
      breadcrumbs.unshift({ label: current.id, href: `/resources/${current.key}` });
      current = current.parent;
    }

    breadcrumbs.unshift({ label: 'Resources', href: '/resources' });

    const subresources = await c.env.storage.list({
      parent: resource,
    });

    return c.html(
      <Layout url={new URL(c.req.url)}>
        <Header
          url={new URL(c.req.url)}
          breadcrumbs={breadcrumbs}
          menu={[
            {
              label: 'Overview',
              href: `/resources/${resource.key}`,
              icon: (
                <svg
                  aria-hidden='true'
                  xmlns='http://www.w3.org/2000/svg'
                  width='16'
                  height='16'
                  viewBox='0 0 24 24'
                  fill='none'
                  class='rotate-180'>
                  <path
                    d='M7 8L7 16M12 11V16M17 9V16M10 22H14C16.8003 22 18.2004 22 19.27 21.455C20.2108 20.9757 20.9757 20.2108 21.455 19.27C22 18.2004 22 16.8003 22 14V10C22 7.19974 22 5.79961 21.455 4.73005C20.9757 3.78924 20.2108 3.02433 19.27 2.54497C18.2004 2 16.8003 2 14 2H10C7.19974 2 5.79961 2 4.73005 2.54497C3.78924 3.02433 3.02433 3.78924 2.54497 4.73005C2 5.79961 2 7.19974 2 10V14C2 16.8003 2 18.2004 2.54497 19.27C3.02433 20.2108 3.78924 20.9757 4.73005 21.455C5.79961 22 7.19974 22 10 22Z'
                    stroke='currentColor'
                    stroke-width='2'
                    stroke-linecap='round'
                    stroke-linejoin='round'
                  />
                </svg>
              ),
            },
            {
              label: 'Schema',
              href: `/resources/${resource.key}/schema`,
              icon: (
                <svg
                  aria-hidden='true'
                  xmlns='http://www.w3.org/2000/svg'
                  width='16'
                  height='16'
                  viewBox='0 0 24 24'
                  fill='none'>
                  <path
                    d='M12 9L12 22M2 9H22M2 15H22M10 22H14C16.8003 22 18.2004 22 19.27 21.455C20.2108 20.9757 20.9757 20.2108 21.455 19.27C22 18.2004 22 16.8003 22 14V10C22 7.19974 22 5.79961 21.455 4.73005C20.9757 3.78924 20.2108 3.02433 19.27 2.54497C18.2004 2 16.8003 2 14 2H10C7.19974 2 5.79961 2 4.73005 2.54497C3.78924 3.02433 3.02433 3.78924 2.54497 4.73005C2 5.79961 2 7.19974 2 10V14C2 16.8003 2 18.2004 2.54497 19.27C3.02433 20.2108 3.78924 20.9757 4.73005 21.455C5.79961 22 7.19974 22 10 22Z'
                    stroke='currentColor'
                    stroke-width='2'
                    stroke-linecap='round'
                    stroke-linejoin='round'
                  />
                </svg>
              ),
            },
          ]}
        />

        <Body>
          <div class='mt-2 flex flex-col gap-4'>
            <div class='flex flex-col gap-4'>
              <h1 class='font-medium text-gray-900 text-md'>Resource Details</h1>

              <dl class='divide-y divide-gray-100'>
                <div class='px-4 py-3 sm:grid sm:grid-cols-3 sm:gap-4'>
                  <dt class='font-medium text-gray-900 text-sm'>ID</dt>

                  <dd class='mt-1 text-gray-700 text-sm/6 sm:col-span-2 sm:mt-0'>
                    {resource.id}
                  </dd>
                </div>

                <div class='px-4 py-3 sm:grid sm:grid-cols-3 sm:gap-4'>
                  <dt class='font-medium text-gray-900 text-sm'>Type</dt>

                  <dd class='mt-1 text-gray-700 text-sm/6 sm:col-span-2 sm:mt-0'>
                    {resource.type.replace(
                      resource.type.charAt(0),
                      resource.type.charAt(0).toUpperCase(),
                    )}
                  </dd>
                </div>

                <div class='px-4 py-3 sm:grid sm:grid-cols-3 sm:gap-4'>
                  <dt class='font-medium text-gray-900 text-sm'>Parent</dt>

                  <dd class='mt-1 text-gray-700 text-sm/6 sm:col-span-2 sm:mt-0'>
                    {resource.parent ? (
                      <Link href={`/resources/${resource.parent.key}`}>
                        {resource.parent.id}
                      </Link>
                    ) : (
                      <span class='text-gray-400'>None</span>
                    )}
                  </dd>
                </div>

                <div class='px-4 py-3 sm:grid sm:grid-cols-3 sm:gap-4'>
                  <dt class='font-medium text-gray-900 text-sm/6'>Files</dt>

                  <dd class='mt-2 text-gray-900 text-sm sm:col-span-2 sm:mt-0'>
                    <ul class='max-w-lg divide-y divide-gray-100 rounded-md border border-gray-200'>
                      {FILES.map(({ icon, name, size }) => (
                        <li
                          key={name}
                          class='flex items-center justify-between px-3 py-2 text-sm/6'>
                          <div class='flex w-0 flex-1 items-center'>
                            <div class='flex min-w-0 flex-1 items-center gap-2'>
                              {icon}

                              <span class='ml-1 truncate font-medium'>{name}</span>
                              <span class='shrink-0 text-gray-400 text-xs'>{size}</span>
                            </div>
                          </div>

                          <div class='ml-4 shrink-0'>
                            <Button
                              href='/resources/create'
                              icon={
                                <svg
                                  aria-hidden='true'
                                  xmlns='http://www.w3.org/2000/svg'
                                  width='16'
                                  height='16'
                                  viewBox='0 0 24 24'
                                  fill='none'>
                                  <path
                                    d='M14 2.5V4.80003C14 5.92013 14 6.48019 14.218 6.90801C14.4097 7.28433 14.7157 7.5903 15.092 7.78204C15.5198 8.00003 16.0799 8.00003 17.2 8.00003H19.5M12 11V17M12 17L14.5 14.5M12 17L9.5 14.5M20 10.3137V14C20 16.8003 20 18.2004 19.455 19.27C18.9757 20.2108 18.2108 20.9757 17.27 21.455C16.2004 22 14.8003 22 12 22V22C9.19974 22 7.79961 22 6.73005 21.455C5.78924 20.9757 5.02433 20.2108 4.54497 19.27C4 18.2004 4 16.8003 4 14V9.77817C4 7.18697 4 5.89136 4.46859 4.88663C4.96536 3.82147 5.82147 2.96536 6.88663 2.46859C7.89136 2 9.18697 2 11.7782 2V2C12.9105 2 13.4766 2 14.0113 2.11855C14.5806 2.24479 15.1235 2.46965 15.6153 2.78296C16.0772 3.07721 16.4775 3.47753 17.2782 4.27817L17.6569 4.65685C18.5216 5.52161 18.954 5.95399 19.2632 6.45858C19.5373 6.90594 19.7394 7.39366 19.8618 7.90384C20 8.47928 20 9.09076 20 10.3137Z'
                                    stroke='currentColor'
                                    stroke-width='2'
                                    stroke-linecap='round'
                                    stroke-linejoin='round'
                                  />
                                </svg>
                              }>
                              Download
                            </Button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </dd>
                </div>
              </dl>
            </div>

            <div class='flex flex-col gap-4'>
              <h1 class='mt-2 font-medium text-gray-900 text-md'>Subresources</h1>

              {subresources.length === 0 ? (
                <p class='text-gray-400 text-sm'>No Resources found.</p>
              ) : (
                <Table resources={subresources} />
              )}
            </div>
          </div>
        </Body>
      </Layout>,
    );
  },
);
