import type { DatabaseMetadata } from '@hive/sdk/database';
import type { NamespaceMetadata } from '@hive/sdk/namespace';
import type { Selector } from '@hive/sdk/selector';
import { type FunctionComponent, useState } from 'react';
import { useNavigate } from 'react-router';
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
import {
  ConsoleIcon,
  CopyIcon,
  DownloadIcon,
  MoreIcon,
  PlusIcon,
  TrashIcon,
} from '@/components/icon';
import { PageBody, PageTitle } from '@/components/layout/page';
import { Section, SectionTitle } from '@/components/layout/page/section';
import { ResourcesList } from '@/components/resource/list';
import { getResourceBreadcrumbs } from '@/utils/breadcrumbs';

export const DatabaseOverview: FunctionComponent<{
  resource: Selector;
  metadata: NamespaceMetadata | DatabaseMetadata;
  resources: Array<Selector>;
}> = ({ resource, resources }) => {
  const navigate = useNavigate();

  const breadcrumbs = getResourceBreadcrumbs(resource);

  const [isDeleting, setIsDeleting] = useState(false);

  return (
    <>
      <PageTitle
        hint='Database'
        actions={
          <>
            <Button onClick={() => navigate(`/resources/${resource.key}/console`)}>
              <ConsoleIcon />
              <span>Console</span>
            </Button>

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

                  <DropdownMenuItem
                    onClick={() =>
                      window.open(`/api/v1/resources/${resource.key}/contents`, '_blank')
                    }>
                    <DownloadIcon size={16} />
                    Download
                  </DropdownMenuItem>
                </DropdownMenuGroup>

                <DropdownMenuSeparator />

                <DropdownMenuGroup>
                  <DropdownMenuItem
                    variant='destructive'
                    onSelect={() => setIsDeleting(true)}>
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
        <div className='grid grid-cols-3 gap-10'>
          <Section
            className='col-span-2'
            title={
              <SectionTitle
                title='Branches'
                actions={
                  <CreateResourceDialog
                    parent={resource}
                    type='branch'>
                    <Button
                      variant='outline'
                      size='sm'>
                      <PlusIcon />
                      <span>Branch</span>
                    </Button>
                  </CreateResourceDialog>
                }
              />
            }>
            <ResourcesList resources={resources.filter((r) => r.type === 'branch')} />
          </Section>

          <Section
            title={
              <SectionTitle
                title='Snapshots'
                actions={
                  <CreateResourceDialog
                    parent={resource}
                    type='snapshot'>
                    <Button
                      variant='outline'
                      size='sm'>
                      <PlusIcon />
                      <span>Snapshot</span>
                    </Button>
                  </CreateResourceDialog>
                }
              />
            }>
            <ResourcesList resources={resources.filter((r) => r.type === 'snapshot')} />
          </Section>
        </div>

        <DeleteResourceDialog
          resource={resource}
          open={isDeleting}
          onOpenChange={setIsDeleting}
        />
      </PageBody>
    </>
  );
};
