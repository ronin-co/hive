import { formatBytes } from '@/lib/bytes';
import { factory } from '@/lib/factory';
import { auth } from '@/lib/middleware';
import { Body } from '@/lib/ui/body';
import { Button } from '@/lib/ui/button';
import { Header } from '@/lib/ui/header';
import { DownloadIcon, FilterIcon, PlusIcon, SchemaIcon } from '@/lib/ui/icon';
import { Layout } from '@/lib/ui/layout';
import { Link } from '@/lib/ui/link';
import { Cell, List, Row } from '@/lib/ui/list';
import { Paragraph } from '@/lib/ui/paragraph';
import { Section } from '@/lib/ui/section';
import { type Stat, Stats } from '@/lib/ui/stats';

export const ListResources = factory.createHandlers(
  auth({ resource: null }),

  async (c) => {
    const resources = await c.env.storage.list({
      parent: null,
      trace: c.get('trace'),
    });

    const stats: Array<Stat> = [
      {
        name: 'Total',
        value: resources.length,
      },
      {
        name: 'Total State Size',
        value: formatBytes(resources.length * 8192),
      },
      {
        name: 'Total Metadata Size',
        value: formatBytes(resources.length * 8),
      },
      {
        name: 'Total Metadata Size',
        value: formatBytes(resources.length * 8),
      },
    ];

    return c.html(
      <Layout url={new URL(c.req.url)}>
        <Header
          url={new URL(c.req.url)}
          breadcrumbs={[{ label: 'Resources', href: '/resources' }]}
          bar={
            <div class='flex flex-row gap-2'>
              <Button
                href='/resources/create'
                icon={<FilterIcon />}>
                Filter
              </Button>

              <Button
                href='/resources/create'
                icon={<PlusIcon />}>
                New
              </Button>
            </div>
          }
        />

        <Body>
          <Section title='Resources'>
            <Stats stats={stats} />
          </Section>

          <Section>
            {resources.length === 0 ? (
              <Paragraph>No Resources found.</Paragraph>
            ) : (
              <List header={['ID', 'Type', 'Parent', 'Size', null]}>
                {resources.map((resource) => (
                  <Row key={resource.key}>
                    <Cell compact={true}>
                      <Link href={`/resources/${resource.key}`}>{resource.id}</Link>
                    </Cell>

                    <Cell compact={true}>
                      {resource.type.replace(
                        resource.type.charAt(0),
                        resource.type.charAt(0).toUpperCase(),
                      )}
                    </Cell>

                    <Cell compact={true}>
                      {resource.parent ? (
                        <Link href={`/resources/${resource.parent.key}`}>
                          {resource.parent.id}
                        </Link>
                      ) : (
                        'None'
                      )}
                    </Cell>

                    <Cell compact={true}>{formatBytes(8192)}</Cell>

                    <Cell
                      compact={true}
                      class='flex flex-row justify-end gap-2'>
                      <Button
                        href={`/resources/${resource.key}/schema`}
                        icon={<SchemaIcon />}
                      />

                      <Button
                        href={`/resources/${resource.key}`}
                        icon={<DownloadIcon />}
                      />
                    </Cell>
                  </Row>
                ))}
              </List>
            )}
          </Section>
        </Body>
      </Layout>,
    );
  },
);
