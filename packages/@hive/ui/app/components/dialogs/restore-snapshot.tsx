import { parseApiResponse } from '@hive/api/response';
import type { Selector } from '@hive/sdk/selector';
import type { FunctionComponent, ReactNode } from 'react';
import { useState } from 'react';
import { toast } from 'sonner';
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
import { RestoreIcon } from '@/components/icon';

export const RestoreSnapshotDialog: FunctionComponent<{
  resource: Selector<'snapshot'>;
  children?: ReactNode | null | undefined;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}> = ({ resource, children, open: controlledOpen, onOpenChange }) => {
  const [internalOpen, setInternalOpen] = useState(false);

  const open = controlledOpen ?? internalOpen;
  const setOpen = onOpenChange ?? setInternalOpen;

  const restore = async () => {
    await fetch(`/api/v1/resources/${resource.key}/contents`, {
      method: 'PUT',
      body: JSON.stringify({
        resource: resource.parent?.key,
        contents: resource.key,
      }),
      headers: {
        'Content-Type': 'application/json',
      },
    })
      .then(parseApiResponse)
      .then(() => {
        toast.success('Snapshot Restored', {
          description: 'The Snapshot has been restored successfully.',
        });

        setOpen(false);
      })
      .catch((err) => {
        toast.error('Error Restoring Snapshot', {
          description:
            import.meta.env.DEV && err instanceof Error
              ? err.message
              : 'An unexpected error occurred while restoring the Snapshot. Please try again.',
          duration: 60_000,
        });
      });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>

      <DialogContent className='sm:max-w-[425px]'>
        <DialogBody>
          <DialogHeader>
            <DialogTitle className='flex items-center gap-1.5'>
              <RestoreIcon size={20} />
              <span>Restore Snapshot</span>
            </DialogTitle>

            <DialogDescription>
              When restoring a Snapshot, the contents of the Database will be replaced
              with the contents of the Snapshot.
            </DialogDescription>
          </DialogHeader>
        </DialogBody>

        <DialogActions>
          <DialogClose asChild>
            <Button variant='outline'>Cancel</Button>
          </DialogClose>

          <Button
            type='submit'
            onClick={restore}>
            Restore Snapshot
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
};
