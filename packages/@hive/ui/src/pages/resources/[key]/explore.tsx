import { resource } from '@hive/server/middleware';
import { Body } from '@/components/body';
import { Header, type HeaderMenuItem } from '@/components/header';
import { ConsoleIcon, OverviewIcon, SchemaIcon } from '@/components/icon';
import { Layout } from '@/components/layout';
import { Section } from '@/components/section';
import type { Selector } from '@hive/sdk/selector';
import { factory } from '@hive/server/factory';
import type { Breadcrumb } from '@/components/breadcrumbs';

export const ResourceExplore = factory.createHandlers(
  resource(),

  // (c, next) => auth({ resource: c.get('resource')! })(c, next),

  async (c) => {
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

    const [{ rows: tables }] = await c.env.storage.query<[{ name: string }]>(
      resource as Selector<'database' | 'snapshot' | 'branch'>,
      {
        statements: ['SELECT name FROM sqlite_master WHERE type = "table"'],
        transaction: false,
      },
    );

    console.log({ tables });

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
          <Section
            title={`${resource.type.charAt(0).toUpperCase()}${resource.type.slice(1)} Explorer`}
          />
        </Body>
      </Layout>,
    );
  },
);
