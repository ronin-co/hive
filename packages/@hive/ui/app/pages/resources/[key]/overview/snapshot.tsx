import type { DatabaseMetadata } from '@hive/sdk/database';
import type { NamespaceMetadata } from '@hive/sdk/namespace';
import type { Selector } from '@hive/sdk/selector';
import { type FunctionComponent, useState } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { Button } from '@/components/button';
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
  TrashIcon,
} from '@/components/icon';
import { PageTitle } from '@/components/layout/page';
import { getResourceBreadcrumbs } from '@/utils/breadcrumbs';

export const SnapshotOverview: FunctionComponent<{
  resource: Selector;
  metadata: NamespaceMetadata | DatabaseMetadata;
  resources: Array<Selector>;
}> = ({ resource }) => {
  const navigate = useNavigate();

  const breadcrumbs = getResourceBreadcrumbs(resource);

  const [isDeleting, setIsDeleting] = useState(false);

  return (
    <>
      <PageTitle
        hint='Snapshot'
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

      {isDeleting && (
        <DeleteResourceDialog
          resource={resource}
          open
          onOpenChange={(open) => !open && setIsDeleting(false)}
        />
      )}
    </>
  );
};
