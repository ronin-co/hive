import { factory } from '@hive/server/factory';
import { Body } from '@/components/body';
import { Header } from '@/components/header';
import { Layout } from '@/components/layout';
import { Section } from '@/components/section';
import { Stats, type Stat } from '@/components/stats';
import { formatBytes } from '@hive/sdk/format';
import type { Selector } from '@hive/sdk/selector';
import { ResourceList } from '~/src/components/resource-list';

export const Resources = factory.createHandlers(async (c) => {
  const resources = await c.env.storage.list({
    parent: null,
  });

  const namespaces = new Array<Selector>();
  const databases = new Array<Selector>();
  const snapshots = new Array<Selector>();
  const branches = new Array<Selector>();

  for (const res of resources) {
    if (res.type === 'namespace') {
      namespaces.push(res);
    } else if (res.type === 'database') {
      databases.push(res);
    } else if (res.type === 'snapshot') {
      snapshots.push(res);
    } else if (res.type === 'branch') {
      branches.push(res);
    }
  }

  const stats: Array<Stat> = [
    {
      name: 'Total',
      value: resources.length,
    },
    {
      name: 'Open',
      value: formatBytes(resources.length * 8192),
    },
  ];

  return c.html(
    <Layout url={new URL(c.req.url)}>
      <Header
        url={new URL(c.req.url)}
        breadcrumbs={[{ label: 'Resources', href: '/resources' }]}
      />

      <Body>
        <Section title='Resources'>
          <Stats stats={stats} />
        </Section>

        <ResourceList
          type='namespace'
          resources={namespaces}
        />

        <ResourceList
          type='database'
          resources={databases}
        />
      </Body>
    </Layout>,
  );
});
