import { factory } from '@/lib/factory';
import { auth } from '@/lib/middleware';
import { Body } from '@/lib/ui/body';
import { Header } from '@/lib/ui/header';
import { Layout } from '@/lib/ui/layout';
import { Section } from '@/lib/ui/section';

export const GetServerDetails = factory.createHandlers(
  auth({ resource: null }),

  (c) => {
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
  },
);
