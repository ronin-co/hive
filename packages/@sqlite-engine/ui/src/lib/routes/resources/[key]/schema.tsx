import { factory } from '@/lib/factory';
import { auth } from '@/lib/middleware';
import { resource } from '@/lib/middleware/lib/resource';
import { Body } from '@/lib/ui/body';
import type { Breadcrumb } from '@/lib/ui/breadcrumbs';
import { Header } from '@/lib/ui/header';
import { ConsoleIcon, HistoryIcon, OverviewIcon, SchemaIcon } from '@/lib/ui/icon';
import { Layout } from '@/lib/ui/layout';
import { Section } from '@/lib/ui/section';
import type { Selector } from '@sqlite-engine/sdk';

export const ResourceDatabaseSchema = factory.createHandlers(
  resource(),

  (c, next) => auth({ resource: c.get('resource')! })(c, next),

  (c) => {
    const resource = c.get('resource')!;

    const breadcrumbs = new Array<Breadcrumb>();

    let current: Selector | null = resource;
    while (current) {
      breadcrumbs.unshift({ label: current.id, href: `/resources/${current.key}` });
      current = current.parent;
    }

    breadcrumbs.unshift({ label: 'Resources', href: '/resources' });

    return c.html(
      <Layout url={new URL(c.req.url)}>
        <Header
          url={new URL(c.req.url)}
          breadcrumbs={[
            { label: 'Resources', href: '/resources' },
            { label: resource.id, href: `/resources/${resource.key}` },
          ]}
          menu={[
            {
              label: 'Overview',
              href: `/resources/${resource.key}`,
              icon: <OverviewIcon />,
            },
            {
              label: 'Log',
              href: `/resources/${resource.key}/log`,
              icon: <HistoryIcon />,
            },
            {
              label: 'Schema',
              href: `/resources/${resource.key}/schema`,
              icon: <SchemaIcon />,
            },
            {
              label: 'Console',
              href: `/resources/${resource.key}/console`,
              icon: <ConsoleIcon />,
            },
          ]}
        />

        <Body>
          <Section title='Database Schema' />
        </Body>
      </Layout>,
    );
  },
);
