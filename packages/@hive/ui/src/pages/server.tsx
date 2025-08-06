import { factory } from '@hive/server/factory';
import { Body } from '@/components/body';
import { Header } from '@/components/header';
import { Layout } from '@/components/layout';
import { Section } from '@/components/section';

export const Server = factory.createHandlers((c) => {
  return c.html(
    <Layout url={new URL(c.req.url)}>
      <Header
        url={new URL(c.req.url)}
        breadcrumbs={[{ label: 'Server', href: '/' }]}
      />

      <Body>
        <Section title='Server' />
      </Body>
    </Layout>,
  );
});
