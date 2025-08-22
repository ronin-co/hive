import { parseApiResponse } from '@hive/api/response';
import type { Selector } from '@hive/sdk/selector';
import type { FunctionComponent, ReactNode } from 'react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { useSWRConfig } from 'swr';
import { Button } from '@/components/button';
import {
  Dialog,
  DialogActions,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/dialog';
import { WarningIcon } from '@/components/icon';
import { RESOURCE_SINGULAR } from '@/utils/resource';

const TOAST_TITLE = new Map<Selector['type'], string>([
  ['namespace', 'Namespace Deleted'],
  ['database', 'Database Deleted'],
  ['branch', 'Branch Deleted'],
  ['snapshot', 'Snapshot Deleted'],
]);

const TOAST_DESCRIPTION = new Map<Selector['type'], string>([
  [
    'namespace',
    'The Namespace has been deleted successfully and is no longer accessible.',
  ],
  ['database', 'The Database has been deleted successfully and is no longer accessible.'],
  ['branch', 'The Branch has been deleted successfully and is no longer accessible.'],
  ['snapshot', 'The Snapshot has been deleted successfully and is no longer accessible.'],
]);

export const DeleteResourceDialog: FunctionComponent<{
  resource: Selector;
  children?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}> = ({ resource, children, open: controlledOpen, onOpenChange }) => {
  const navigate = useNavigate();
  const { mutate } = useSWRConfig();

  const [internalOpen, setInternalOpen] = useState(false);

  const open = controlledOpen ?? internalOpen;
  const setOpen = onOpenChange ?? setInternalOpen;

  const confirm = async () => {
    await fetch(`/api/v1/resources/${resource.key}`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
      },
    })
      .then(parseApiResponse)
      .then(() => {
        toast.success(TOAST_TITLE.get(resource.type)!, {
          description: TOAST_DESCRIPTION.get(resource.type)!,
        });

        // Mutate client-side Resource lists.
        mutate('/api/resources');
        if (resource.parent) mutate(`/api/resources/${resource.parent.key}/resources`);

        // Navigate to the parent resource.
        if (window.location.pathname.startsWith(`/resources/${resource.key}`)) {
          navigate(resource.parent ? `/resources/${resource.parent.key}` : '/resources');
        } else {
          navigate(window.location.pathname);
        }

        setOpen(false);
      })
      .catch((err) => {
        toast.error(`Error Deleting ${RESOURCE_SINGULAR.get(resource.type)}`, {
          description:
            import.meta.env.DEV && err instanceof Error
              ? err.message
              : `An unexpected error occurred while deleting the ${RESOURCE_SINGULAR.get(resource.type)}. Please try again.`,
          duration: 60_000,
        });
      });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={setOpen}>
      {children && <DialogTrigger asChild>{children}</DialogTrigger>}

      <DialogContent className='sm:max-w-[425px]'>
        <DialogBody>
          <DialogHeader>
            <DialogTitle className='flex items-center gap-1.5 text-destructive'>
              <WarningIcon size={20} />
              <span>Confirm Deletion</span>
            </DialogTitle>

            <DialogDescription className='space-y-1.5 text-primary'>
              <p>
                Are you sure you want to delete{' '}
                <span className='font-medium'>
                  {RESOURCE_SINGULAR.get(resource.type)} {resource.id}
                </span>
                ?
              </p>

              <p>
                This action is <span className='font-medium'>irreversible</span>.
              </p>
            </DialogDescription>
          </DialogHeader>
        </DialogBody>

        <DialogActions>
          <DialogClose asChild>
            <Button variant='outline'>Cancel</Button>
          </DialogClose>

          <Button
            variant='destructive'
            onClick={confirm}>
            Delete Permanently
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
};
