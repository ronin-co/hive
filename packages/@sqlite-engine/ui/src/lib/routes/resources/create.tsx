import { factory } from '@/lib/factory';
import { auth } from '@/lib/middleware';
import { Body } from '@/lib/ui/body';
import { Header } from '@/lib/ui/header';
import { Layout } from '@/lib/ui/layout';

export const CreateResource = factory.createHandlers(
  auth({ resource: null }),

  (c) => {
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
          <p class='text-gray-400 text-sm'>Create a new Resource.</p>
        </Body>
      </Layout>,
    );
  },
);
