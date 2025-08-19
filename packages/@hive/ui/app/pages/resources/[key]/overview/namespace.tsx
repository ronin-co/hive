import type { DatabaseMetadata } from '@hive/sdk/database';
import type { NamespaceMetadata } from '@hive/sdk/namespace';
import type { Selector } from '@hive/sdk/selector';
import { type FunctionComponent, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/button';
import { CreateResourceDialog } from '@/components/dialogs/create-resource';
import { DeleteResourceDialog } from '@/components/dialogs/delete-resource';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/dropdown-menu';
import { CopyIcon, MoreIcon, PlusIcon, TrashIcon } from '@/components/icon';
import { PageBody, PageTitle } from '@/components/layout/page';
import { Section, SectionTitle } from '@/components/layout/page/section';
import { ResourcesList } from '@/components/resource/list';
import { Stats } from '@/components/stats';
import { getResourceBreadcrumbs } from '@/utils/breadcrumbs';
import { RESOURCE_SINGULAR } from '@/utils/resource';

export const NamespaceOverview: FunctionComponent<{
  resource: Selector;
  metadata: NamespaceMetadata | DatabaseMetadata;
  resources: Array<Selector>;
}> = ({ resource, resources }) => {
  const breadcrumbs = getResourceBreadcrumbs(resource);

  const [isDeleting, setIsDeleting] = useState(false);

  return (
    <>
      <PageTitle
        hint={RESOURCE_SINGULAR.get(resource.type)}
        actions={
          <>
            <CreateResourceDialog
              parent={resource}
              type='database'>
              <Button>
                <PlusIcon />
                <span>New Database</span>
              </Button>
            </CreateResourceDialog>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant='outline'
                  size='icon'
                  className='size-8'>
                  <MoreIcon />
                </Button>
              </DropdownMenuTrigger>

              <DropdownMenuContent align='end'>
                <DropdownMenuGroup>
                  <DropdownMenuItem
                    onClick={() =>
                      navigator.clipboard
                        .writeText(resource.key)
                        .then(() => toast.success('Copied to Clipboard'))
                    }>
                    <CopyIcon size={16} />
                    Copy ID
                  </DropdownMenuItem>
                </DropdownMenuGroup>

                <DropdownMenuSeparator />

                <DropdownMenuGroup>
                  <DropdownMenuItem
                    variant='destructive'
                    onClick={() => setIsDeleting(true)}>
                    <TrashIcon size={16} />
                    Delete
                  </DropdownMenuItem>
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        }
        breadcrumbs={breadcrumbs}
        title={resource.id}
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
                  parent={resource}
                  type='namespace'>
                  <Button
                    variant='outline'
                    size='sm'>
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
                  parent={resource}
                  type='database'>
                  <Button
                    variant='outline'
                    size='sm'>
                    <PlusIcon />
                    <span>Database</span>
                  </Button>
                </CreateResourceDialog>
              }
            />
          }>
          <ResourcesList resources={resources.filter((r) => r.type === 'database')} />
        </Section>

        <DeleteResourceDialog
          resource={resource}
          open={isDeleting}
          onOpenChange={setIsDeleting}
        />
      </PageBody>
    </>
  );
};
