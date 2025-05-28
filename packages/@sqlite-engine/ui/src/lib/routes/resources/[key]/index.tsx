import { formatBytes } from '@/lib/bytes';
import { factory } from '@/lib/factory';
import { auth } from '@/lib/middleware';
import { resource } from '@/lib/middleware/lib/resource';
import { Body } from '@/lib/ui/body';
import type { Breadcrumb } from '@/lib/ui/breadcrumbs';
import { Button } from '@/lib/ui/button';
import { Header } from '@/lib/ui/header';
import { Layout } from '@/lib/ui/layout';
import { Link } from '@/lib/ui/link';
import { Paragraph } from '@/lib/ui/paragraph';
import { Section } from '@/lib/ui/section';
import type { Selector } from '@sqlite-engine/sdk';
import { Bold } from '~/src/lib/ui/bold';
import {
  DatabaseIcon,
  DownloadIcon,
  EditIcon,
  JsonIcon,
  OverviewIcon,
  ReplaceIcon,
  SchemaIcon,
} from '~/src/lib/ui/icon';
import { Cell, List, Row } from '~/src/lib/ui/list';

export const GetResourceDetails = factory.createHandlers(
  resource(),

  (c, next) => auth({ resource: c.get('resource')! })(c, next),

  async (c) => {
    const resource = c.get('resource')!;

    const breadcrumbs = new Array<Breadcrumb>();

    let current: Selector | null = resource;
    while (current) {
      breadcrumbs.unshift({ label: current.id, href: `/resources/${current.key}` });
      current = current.parent;
    }

    breadcrumbs.unshift({ label: 'Resources', href: '/resources' });

    const subresources = await c.env.storage.list({
      parent: resource,
    });

    const size = await c.env.storage.getSize(resource);
    const hash = await c.env.storage.getHash(resource);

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
              label: 'Schema',
              href: `/resources/${resource.key}/schema`,
              icon: <SchemaIcon />,
            },
          ]}
        />

        <Body>
          <Section title='Resource Details'>
            <List>
              <Row hover={false}>
                <Cell>
                  <Bold>ID</Bold>
                </Cell>

                <Cell>{resource.id}</Cell>
              </Row>

              <Row hover={false}>
                <Cell>
                  <Bold>Type</Bold>
                </Cell>

                <Cell>
                  {resource.type.replace(
                    resource.type.charAt(0),
                    resource.type.charAt(0).toUpperCase(),
                  )}
                </Cell>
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
                  <Bold>Metadata</Bold>
                </Cell>

                <Cell class='font-mono'>{JSON.stringify({}, null, 2)}</Cell>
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

                            <div class='relative'>
                              <span class='shrink-0 text-neutral-500 text-xs opacity-100 transition duration-300 group-hover:select-none group-hover:opacity-0 dark:text-neutral-500'>
                                {formatBytes(size)}
                              </span>

                              <span class='absolute top-0 left-0 shrink-0 text-neutral-500 text-xs opacity-0 transition duration-300 group-hover:opacity-100 dark:text-neutral-500'>
                                {hash}
                              </span>
                            </div>
                          </span>
                        </Cell>

                        <Cell
                          class='flex flex-row justify-end gap-2'
                          compact={true}
                          border={false}>
                          <Button
                            href={`/api/resources/${resource.key}/contents`}
                            icon={<EditIcon />}
                          />

                          <Button
                            href={`/api/resources/${resource.key}/contents`}
                            icon={<DownloadIcon />}
                          />
                        </Cell>
                      </Row>

                      <Row class='group'>
                        <Cell compact={true}>
                          <span class='ml-1 flex flex-row items-center justify-start gap-2 text-neutral-900 dark:text-neutral-100'>
                            <DatabaseIcon size={18} />

                            <Bold>db.sqlite</Bold>

                            <div class='relative'>
                              <span class='shrink-0 text-neutral-500 text-xs opacity-100 transition duration-300 group-hover:select-none group-hover:opacity-0 dark:text-neutral-500'>
                                {formatBytes(size)}
                              </span>

                              <span class='absolute top-0 left-0 shrink-0 text-neutral-500 text-xs opacity-0 transition duration-300 group-hover:opacity-100 dark:text-neutral-500'>
                                {hash}
                              </span>
                            </div>
                          </span>
                        </Cell>

                        <Cell
                          class='flex flex-row justify-end gap-2'
                          compact={true}>
                          <Button
                            href={`/api/resources/${resource.key}/contents`}
                            icon={<ReplaceIcon />}
                          />

                          <Button
                            href={`/api/resources/${resource.key}/contents`}
                            icon={<DownloadIcon />}
                          />
                        </Cell>
                      </Row>

                      <Row class='group'>
                        <Cell compact={true}>
                          <span class='ml-1 flex flex-row items-center justify-start gap-2 text-neutral-900 dark:text-neutral-100'>
                            <DatabaseIcon size={18} />

                            <Bold>log.sqlite</Bold>

                            <div class='relative'>
                              <span class='shrink-0 text-neutral-500 text-xs opacity-100 transition duration-300 group-hover:select-none group-hover:opacity-0 dark:text-neutral-500'>
                                {formatBytes(size)}
                              </span>

                              <span class='absolute top-0 left-0 shrink-0 text-neutral-500 text-xs opacity-0 transition duration-300 group-hover:opacity-100 dark:text-neutral-500'>
                                {hash}
                              </span>
                            </div>
                          </span>
                        </Cell>

                        <Cell
                          class='flex flex-row justify-end gap-2'
                          compact={true}>
                          <Button
                            href={`/api/resources/${resource.key}/contents`}
                            icon={<DownloadIcon />}
                          />
                        </Cell>
                      </Row>
                    </List>
                  </div>
                </Cell>
              </Row>
            </List>
          </Section>

          <Section title='Subresources'>
            {subresources.length === 0 ? (
              <Paragraph>Resource has no Subresources.</Paragraph>
            ) : (
              <List header={['ID', 'Type', 'Size', null]}>
                {subresources.map((subresource) => (
                  <Row key={subresource.key}>
                    <Cell compact={true}>
                      <Link href={`/resources/${subresource.key}`}>{subresource.id}</Link>
                    </Cell>

                    <Cell compact={true}>
                      {subresource.type.replace(
                        subresource.type.charAt(0),
                        subresource.type.charAt(0).toUpperCase(),
                      )}
                    </Cell>

                    <Cell compact={true}>{formatBytes(8192)}</Cell>

                    <Cell
                      compact={true}
                      class='flex flex-row justify-end gap-2'>
                      <Button
                        href={`/resources/${subresource.key}/schema`}
                        icon={<SchemaIcon />}
                      />

                      <Button
                        href={`/api/resources/${subresource.key}/contents`}
                        icon={<DownloadIcon />}
                      />
                    </Cell>
                  </Row>
                ))}
              </List>
            )}
          </Section>

          <Section title='Delete Resource'>
            <Paragraph>
              Deleting a Resource will also cause all of its Subresources to be deleted.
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
