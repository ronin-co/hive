import { Selector } from '@hive/sdk/selector';
import type { FunctionComponent } from 'react';
import { Button } from '@/components/button';
import { CreateResourceDialog } from '@/components/dialogs/create-resource';
import { PlusIcon } from '@/components/icon';
import { PageBody, PageTitle } from '@/components/layout/page';
import { Section, SectionTitle } from '@/components/layout/page/section';
import { ResourcesList } from '@/components/resource/list';
import { Stats } from '@/components/stats';
import { getContext } from '@/utils/context';
import type { Route } from './+types/index';

export const loader = async ({ context }: Route.LoaderArgs) => {
  const ctx = await getContext(context);

  const resources = await ctx.storage
    .list({ parent: null })
    .then((resources) => resources.map(({ key }) => key));

  return {
    resources,
  };
};

export const meta = () => [
  { title: 'Resources ⋅ Hive' },
  {
    name: 'description',
    content: 'View and manage resources.',
  },
];

const Page: FunctionComponent<Route.ComponentProps> = ({ loaderData }) => {
  const resources = loaderData.resources.map((key) => new Selector(key));

  return (
    <>
      <PageTitle
        title='Resources'
        actions={
          <CreateResourceDialog
            parent={null}
            type='database'>
            <Button>
              <PlusIcon />
              <span>New Database</span>
            </Button>
          </CreateResourceDialog>
        }
      />

      <PageBody>
        <Stats
          stats={[
            {
              key: 'namespaces',
              label: 'Namespaces',
              value: resources.filter((r) => r.type === 'namespace').length,
            },
            {
              key: 'databases',
              label: 'Databases',
              value: resources.filter((r) => r.type === 'database').length,
            },
          ]}
        />

        <Section
          title={
            <SectionTitle
              title='Namespaces'
              actions={
                <CreateResourceDialog
                  parent={null}
                  type='namespace'>
                  <Button
                    size='sm'
                    variant='outline'>
                    <PlusIcon />
                    <span> Namespace</span>
                  </Button>
                </CreateResourceDialog>
              }
            />
          }>
          <ResourcesList resources={resources.filter((r) => r.type === 'namespace')} />
        </Section>

        <Section
          title={
            <SectionTitle
              title='Databases'
              actions={
                <CreateResourceDialog
                  parent={null}
                  type='database'>
                  <Button
                    size='sm'
                    variant='outline'>
                    <PlusIcon />
                    <span>Database</span>
                  </Button>
                </CreateResourceDialog>
              }
            />
          }>
          <ResourcesList resources={resources.filter((r) => r.type === 'database')} />
        </Section>
      </PageBody>
    </>
  );
};

export default Page;
