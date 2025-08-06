import { factory } from '@hive/server/factory';
import { Body } from '@/components/body';
import { Header } from '@/components/header';
import { Layout } from '@/components/layout';
import { Section } from '@/components/section';

export const Storage = factory.createHandlers((c) => {
  return c.html(
    <Layout url={new URL(c.req.url)}>
      <Header
        url={new URL(c.req.url)}
        breadcrumbs={[{ label: 'Storage', href: '/' }]}
      />

      <Body>
        <Section title='Storage' />
      </Body>
    </Layout>,
  );
});
