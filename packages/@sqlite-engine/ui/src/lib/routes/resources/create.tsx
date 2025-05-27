import { factory } from '@/lib/factory';
import { auth } from '@/lib/middleware';
import { Body } from '@/lib/ui/body';
import { Header } from '@/lib/ui/header';
import { Layout } from '@/lib/ui/layout';
import { Section } from '@/lib/ui/section';

export const CreateResource = factory.createHandlers(
  auth({ resource: null }),

  (c) =>
    c.html(
      <Layout url={new URL(c.req.url)}>
        <Header
          url={new URL(c.req.url)}
          breadcrumbs={[
            { label: 'Resources', href: '/resources' },
            { label: 'Create', href: '/resources/create' },
          ]}
        />

        <Body>
          <Section title='Create a new Resource.' />
        </Body>
      </Layout>,
    ),
);
