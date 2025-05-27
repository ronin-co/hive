import { formatBytes } from '@/lib/bytes';
import { factory } from '@/lib/factory';
import { auth } from '@/lib/middleware';
import { Body } from '@/lib/ui/body';
import { Button } from '@/lib/ui/button';
import { Header } from '@/lib/ui/header';
import { Layout } from '@/lib/ui/layout';
import { Paragraph } from '@/lib/ui/paragraph';
import { Section } from '@/lib/ui/section';
import { type Stat, Stats } from '@/lib/ui/stats';
import { Table } from '@/lib/ui/table';

export const ListResources = factory.createHandlers(
  auth({ resource: null }),

  async (c) => {
    const resources = await c.env.storage.list({
      parent: null,
      trace: c.get('trace'),
    });

    const stats: Array<Stat> = [
      {
        name: 'Total',
        value: resources.length,
      },
      {
        name: 'Total State Size',
        value: formatBytes(resources.length * 8192),
      },
      {
        name: 'Total Metadata Size',
        value: formatBytes(resources.length * 8),
      },
    ];

    return c.html(
      <Layout url={new URL(c.req.url)}>
        <Header
          url={new URL(c.req.url)}
          breadcrumbs={[{ label: 'Resources', href: '/resources' }]}
          bar={
            <div class='flex flex-row gap-2'>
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
                      d='M3 6H21M6 12H18M10 18H14'
                      stroke='currentColor'
                      stroke-width='2'
                      stroke-linecap='round'
                    />
                  </svg>
                }>
                Filter
              </Button>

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
                      d='M5 12H12M19 12H12M12 12V5M12 12V19'
                      stroke='currentColor'
                      stroke-width='2'
                      stroke-linecap='round'
                      stroke-linejoin='round'
                    />
                  </svg>
                }>
                New
              </Button>
            </div>
          }
        />

        <Body>
          <Section title='Resources'>
            <Stats stats={stats} />
          </Section>

          <Section>
            {resources.length === 0 ? (
              <Paragraph>No Resources found.</Paragraph>
            ) : (
              <Table resources={resources} />
            )}
          </Section>
        </Body>
      </Layout>,
    );
  },
);
