import { factory } from '@/lib/factory';
import { auth } from '@/lib/middleware';
import { resource } from '@/lib/middleware/lib/resource';
import { Body } from '@/lib/ui/body';
import type { Breadcrumb } from '@/lib/ui/breadcrumbs';
import { Button } from '@/lib/ui/button';
import { Header } from '@/lib/ui/header';
import {
  ConsoleIcon,
  HistoryIcon,
  OverviewIcon,
  PlayIcon,
  SchemaIcon,
} from '@/lib/ui/icon';
import { Layout } from '@/lib/ui/layout';
import { Paragraph } from '@/lib/ui/paragraph';
import { Section } from '@/lib/ui/section';
import type { Selector } from '@sqlite-engine/sdk';

export const ResourceDatabaseConsole = factory.createHandlers(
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
          breadcrumbs={breadcrumbs}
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
          <Section title='Database Console'>
            <div class='flex flex-col overflow-hidden rounded-lg border border-neutral-200 dark:border-neutral-800'>
              <textarea class='min-h-56 w-full px-3 py-2 font-mono text-neutral-900 text-sm focus:outline-none dark:text-neutral-100' />

              <div class='flex flex-row items-center justify-end justify-between gap-2 border-neutral-200 border-t p-2 dark:border-neutral-800'>
                <Button
                  icon={<PlayIcon fill={true} />}
                  color='action'
                  size='base'
                  href='#'>
                  Run Transaction
                </Button>
              </div>
            </div>
          </Section>

          <Section title='Query History'>
            <Paragraph>No queries run yet.</Paragraph>
          </Section>
        </Body>
      </Layout>,
    );
  },
);
