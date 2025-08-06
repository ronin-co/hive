import { factory } from '@hive/server/factory';
import { resource } from '@hive/server/middleware';
import { Body } from '@/components/body';
import { Bold } from '@/components/bold';
import type { Breadcrumb } from '@/components/breadcrumbs';
import { Button } from '@/components/button';
import { Header, type HeaderMenuItem } from '@/components/header';
import {
  ConsoleIcon,
  DatabaseIcon,
  DownloadIcon,
  JsonIcon,
  OverviewIcon,
  SchemaIcon,
} from '@/components/icon';
import { Layout } from '@/components/layout';
import { Link } from '@/components/link';
import { Cell, List, Row } from '@/components/list';
import { Paragraph } from '@/components/paragraph';
import { Section } from '@/components/section';
import type { Selector } from '@hive/sdk/selector';
import { formatBytes } from '@hive/sdk/format';
import { ResourceList } from '@/components/resource-list';
import { getCapitalizedResourceType } from '@/lib/selector';
import { Stats } from '~/src/components/stats';

export const Resource = factory.createHandlers(
  resource(),

  // (c, next) => auth({ resource: c.get('resource')! })(c, next),

  async (c) => {
    const resource = c.get('resource')!;

    // Handle `metadata.json` downloads.
    if (c.req.query('d') === 'metadata.json')
      return new Response(
        JSON.stringify(await c.env.storage.getMetadata(resource), null, 2),
        {
          headers: {
            'Content-Disposition': `attachment; filename="${resource.id}_metadata.json"`,
            'Content-Type': 'application/json',
          },
        },
      );

    // Handle `db.sqlite` downloads.
    if (c.req.query('d') === 'db.sqlite') {
      const contents = await c.env.storage.getContents(
        resource as Selector<'database' | 'snapshot' | 'branch'>,
      );

      return c.body(contents.stream, {
        status: 200,
        statusText: 'OK',
        headers: {
          'Content-Type': 'application/octet-stream',
          'Content-Disposition': `attachment; filename="${resource.id}.sqlite"`,
          'Content-Length': contents.length.toString(),

          // There's currently an issue where a `Response` object omits the
          // `Content-Length` header when it also contains a `Content-Type`
          // header. This workaround ensures that the length of the binary
          // contents can still be correctly read by clients.
          'Binary-Size': contents.length.toString(),
        },
      });
    }

    const type = getCapitalizedResourceType(resource.type);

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

    const namespaces = new Array<Selector>();
    const databases = new Array<Selector>();
    const snapshots = new Array<Selector>();
    const branches = new Array<Selector>();

    for (const res of await c.env.storage.list({
      parent: resource as Selector<'namespace' | 'database'>,
    })) {
      if (res.type === 'namespace') {
        namespaces.push(res);
      } else if (res.type === 'database') {
        databases.push(res);
      } else if (res.type === 'snapshot') {
        snapshots.push(res);
      } else if (res.type === 'branch') {
        branches.push(res);
      }
    }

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
          <Section title={`${type} Overview`}>
            <Stats
              class='mb-6'
              stats={
                resource.type === 'namespace'
                  ? [
                      {
                        name: 'Namespaces',
                        value: namespaces.length,
                      },
                      {
                        name: 'Databases',
                        value: databases.length,
                      },
                    ]
                  : [
                      {
                        name: 'Size',
                        value: formatBytes(
                          await c.env.storage.getSize(
                            resource as Selector<'database' | 'snapshot' | 'branch'>,
                          ),
                        ),
                      },
                      {
                        name: 'Tables',
                        value: 7,
                      },
                      {
                        name: 'Snapshots',
                        value: snapshots.length,
                      },
                      {
                        name: 'Branches',
                        value: branches.length,
                      },
                    ]
              }
            />

            <List>
              <Row hover={false}>
                <Cell>
                  <Bold>ID</Bold>
                </Cell>

                <Cell>{resource.id}</Cell>
              </Row>

              <Row hover={false}>
                <Cell>
                  <Bold>Key</Bold>
                </Cell>

                <Cell className='truncate'>{resource.key}</Cell>
              </Row>

              <Row hover={false}>
                <Cell>
                  <Bold>Parent</Bold>
                </Cell>

                <Cell>
                  {resource.parent ? (
                    <Link href={`/resources/${resource.parent.key}`}>
                      {resource.parent.id}
                    </Link>
                  ) : (
                    'None'
                  )}
                </Cell>
              </Row>

              <Row hover={false}>
                <Cell class='align-top'>
                  <Bold>Files</Bold>
                </Cell>

                <Cell>
                  <div class='w-full max-w-xl'>
                    <List class='overflow-hidden rounded-xl border border-neutral-200 dark:border-neutral-800'>
                      <Row class='group'>
                        <Cell
                          compact={true}
                          border={false}>
                          <span class='ml-1 flex flex-row items-center justify-start gap-2 text-neutral-900 dark:text-neutral-100'>
                            <JsonIcon size={18} />

                            <Bold>metadata.json</Bold>

                            <div class='relative text-neutral-500 text-xs dark:text-neutral-500'>
                              {formatBytes(8192)}
                            </div>
                          </span>
                        </Cell>

                        <Cell
                          class='flex flex-row justify-end gap-2'
                          compact={true}
                          border={false}>
                          <Button
                            href={`/resources/${resource.key}?d=metadata.json`}
                            icon={<DownloadIcon />}
                          />
                        </Cell>
                      </Row>

                      {(resource.type === 'database' ||
                        resource.type === 'snapshot' ||
                        resource.type === 'branch') && (
                        <Row class='group'>
                          <Cell compact={true}>
                            <span class='ml-1 flex flex-row items-center justify-start gap-2 text-neutral-900 dark:text-neutral-100'>
                              <DatabaseIcon size={18} />

                              <Bold>db.sqlite</Bold>

                              <span class='text-neutral-500 text-xs dark:text-neutral-500'>
                                {formatBytes(8192)}
                              </span>
                            </span>
                          </Cell>

                          <Cell
                            class='flex flex-row justify-end gap-2'
                            compact={true}>
                            <Button
                              href={`/resources/${resource.key}?d=db.sqlite`}
                              icon={<DownloadIcon />}
                            />
                          </Cell>
                        </Row>
                      )}
                    </List>
                  </div>
                </Cell>
              </Row>
            </List>
          </Section>

          {resource.type === 'namespace' && (
            <ResourceList
              type='namespace'
              parent={resource}
              resources={namespaces}
            />
          )}

          {resource.type === 'namespace' && (
            <ResourceList
              type='database'
              parent={resource}
              resources={databases}
            />
          )}

          {resource.type === 'database' && (
            <ResourceList
              type='snapshot'
              parent={resource}
              resources={snapshots}
            />
          )}

          {(resource.type === 'database' || resource.type === 'branch') && (
            <ResourceList
              type='branch'
              parent={resource}
              resources={branches}
            />
          )}

          {resource.type === 'snapshot' && (
            <Section title='Restore Snapshot'>
              <Paragraph class='max-w-3/4'>
                Restoring a Snapshot will replace the entire state of the Database with
                the state of the Snapshot.
              </Paragraph>

              <div>
                <Button
                  href={`/resources/${resource.key}?restore=true`}
                  size='base'
                  color='action'>
                  Restore Snapshot
                </Button>
              </div>
            </Section>
          )}

          <Section title={`Delete ${type}`}>
            <Paragraph class='max-w-3/4'>
              {resource.type === 'namespace'
                ? 'Deleting a Namespace is permanent and will also cause all of its nested Namespaces and Databases to be deleted.'
                : resource.type === 'database'
                  ? 'Deleting a Database is permanent and will also cause all of its nested Snapshots and Branches to be deleted.'
                  : resource.type === 'snapshot'
                    ? 'Deleting a Snapshot is permanent.'
                    : 'Deleting a Branch is permanent and will also cause all of its nested Branches to be deleted.'}
            </Paragraph>

            <div>
              <Button
                href={`/api/resources/${resource.key}/delete`}
                size='base'
                color='danger'>
                Permanently Delete
              </Button>
            </div>
          </Section>
        </Body>
      </Layout>,
    );
  },
);
