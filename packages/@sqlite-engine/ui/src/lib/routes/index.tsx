import { formatBytes } from '@/lib/bytes';
import { factory } from '@/lib/factory';
import { auth } from '@/lib/middleware';
import { Body } from '@/lib/ui/body';
import { Header } from '@/lib/ui/header';
import { Layout } from '@/lib/ui/layout';
import { Section } from '@/lib/ui/section';
import { type Stat, Stats } from '@/lib/ui/stats';

export const GetInstanceDetails = factory.createHandlers(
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
        name: 'Total Log Size',
        value: formatBytes(resources.length * 8),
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
          breadcrumbs={[{ label: 'Overview', href: '/' }]}
        />

        <Body>
          <Section title='Resources'>
            <Stats stats={stats} />
          </Section>
        </Body>
      </Layout>,
    );
  },
);
