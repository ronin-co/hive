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
import { MergeIcon } from '@/components/icon';

export const MergeBranchDialog: FunctionComponent<{
  resource: Selector<'branch'>;
  children?: ReactNode | null | undefined;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}> = ({ resource, children, open: controlledOpen, onOpenChange }) => {
  const [internalOpen, setInternalOpen] = useState(false);

  const open = controlledOpen ?? internalOpen;
  const setOpen = onOpenChange ?? setInternalOpen;

  const merge = async () => {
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
        toast.success('Branch Merged', {
          description: 'The Branch has been merged successfully.',
        });

        setOpen(false);
      })
      .catch((err) => {
        toast.error('Error Merging Branch', {
          description:
            import.meta.env.DEV && err instanceof Error
              ? err.message
              : 'An unexpected error occurred while merging the Branch. Please try again.',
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
            <DialogTitle className='flex items-center gap-1.5'>
              <MergeIcon size={20} />
              <span>Merge Branch</span>
            </DialogTitle>

            <DialogDescription>
              Merging a Branch will replace the contents of the Branch with the contents
              of the Branch.
            </DialogDescription>
          </DialogHeader>
        </DialogBody>

        <DialogActions>
          <DialogClose asChild>
            <Button variant='outline'>Cancel</Button>
          </DialogClose>

          <Button
            type='submit'
            onClick={merge}>
            Merge Branch
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
};
