import { factory } from '@hive/server/factory';
import { Body } from '@/components/body';
import { Header } from '@/components/header';
import { Layout } from '@/components/layout';
import { Section } from '@/components/section';
import type { Selector } from '@hive/sdk/selector';
import { getCapitalizedResourceType } from '@/lib/selector';

export const CreateResource = factory.createHandlers((c) => {
  const type = ['namespace', 'database', 'snapshot', 'branch'].includes(
    c.req.query('type') ?? '',
  )
    ? (c.req.query('type') as Selector['type'])
    : null;

  return c.html(
    <Layout url={new URL(c.req.url)}>
      <Header
        url={new URL(c.req.url)}
        breadcrumbs={[
          { label: 'Resources', href: '/resources' },
          { label: 'Create', href: '/resources/create' },
        ]}
      />

      <Body>
        <Section
          title={`Create ${type ? getCapitalizedResourceType(type) : 'Resource'}`}
        />
      </Body>
    </Layout>,
  );
});
