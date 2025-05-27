import { factory } from '@/lib/factory';
import { auth } from '@/lib/middleware';
import { Body } from '@/lib/ui/body';
import { Header } from '@/lib/ui/header';
import { Layout } from '@/lib/ui/layout';
import { Section } from '@/lib/ui/section';

export const GetStorageDetails = factory.createHandlers(
  auth({ resource: null }),

  (c) => {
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
  },
);
