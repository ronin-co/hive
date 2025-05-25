import { factory } from '@/lib/factory';
import { auth } from '@/lib/middleware';
import { Body } from '@/lib/ui/body';
import { Header } from '@/lib/ui/header';
import { Layout } from '@/lib/ui/layout';

export const GetInstanceDetails = factory.createHandlers(
  auth({ resource: null }),

  (c) => {
    return c.html(
      <Layout url={new URL(c.req.url)}>
        <Header
          url={new URL(c.req.url)}
          breadcrumbs={[{ label: 'Overview', href: '/' }]}
        />

        <Body>
          <h1 class='font-medium text-2xl'>Overview</h1>
        </Body>
      </Layout>,
    );
  },
);
