import { auth, resource } from '@hive/server/middleware';
import { Body } from '@/components/body';
import { Header, type HeaderMenuItem } from '@/components/header';
import { ConsoleIcon, OverviewIcon, PlayIcon, SchemaIcon } from '@/components/icon';
import { Layout } from '@/components/layout';
import { Paragraph } from '@/components/paragraph';
import { Section } from '@/components/section';
import { factory } from '@hive/server/factory';
import type { Breadcrumb } from '@/components/breadcrumbs';
import type { Selector } from '@hive/sdk/selector';
import { Button } from '@/components/button';

export const ResourceConsole = factory.createHandlers(
  resource(),

  (c, next) => auth({ resource: c.get('resource')! })(c, next),

  (c) => {
    const resource = c.get('resource')!;

    const breadcrumbs = new Array<Breadcrumb>();

    let current: Selector | null = resource;
    while (current) {
      breadcrumbs.unshift({
        label: (
          <span class='flex flex-row items-center gap-1.5'>
            <span class='-ml-0.5 select-none rounded bg-neutral-100 px-1 font-semibold text-neutral-600 text-xs dark:bg-neutral-800/50 dark:text-neutral-500'>
              {current.type === 'namespace'
                ? 'NS'
                : current.type === 'database'
                  ? 'DB'
                  : current.type === 'snapshot'
                    ? 'SN'
                    : 'BR'}
            </span>

            {current.id}
          </span>
        ),
        href: `/resources/${current.key}`,
      });
      current = current.parent;
    }

    breadcrumbs.unshift({ label: 'Resources', href: '/resources' });

    return c.html(
      <Layout url={new URL(c.req.url)}>
        <Header
          url={new URL(c.req.url)}
          breadcrumbs={breadcrumbs}
          menu={
            [
              {
                label: 'Overview',
                href: `/resources/${resource.key}`,
                icon: <OverviewIcon />,
              },
              (resource.type === 'database' ||
                resource.type === 'snapshot' ||
                resource.type === 'branch') && {
                label: 'Explore',
                href: `/resources/${resource.key}/explore`,
                icon: <SchemaIcon />,
              },
              (resource.type === 'database' ||
                resource.type === 'snapshot' ||
                resource.type === 'branch') && {
                label: 'Console',
                href: `/resources/${resource.key}/console`,
                icon: <ConsoleIcon />,
              },
            ].filter(Boolean) as Array<HeaderMenuItem>
          }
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
